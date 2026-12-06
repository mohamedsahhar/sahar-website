import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { createSlug, createUniqueSlug } from "@/lib/naming"
import { prisma } from "@/lib/prisma"

const imagePath = /^\/api\/images\/website\/[a-z0-9-]+\/[a-f0-9-]+\.(?:jpg|png|webp|heic|heif)$/i

const listingSelect = { id: true, isActive: true, brandId: true, categoryId: true } as const
const validId = (id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0 && id <= 2147483647

export async function getPosShopPublication(request: Request) {
  const posProductId = Number(new URL(request.url).searchParams.get("posProductId"))
  if (!validId(posProductId)) return NextResponse.json({ error: "Invalid POS product." }, { status: 400 })
  const listing = await prisma.product.findUnique({ where: { posProductId }, select: listingSelect })
  return NextResponse.json(listing ?? { id: null, isActive: false, brandId: null, categoryId: null })
}

export async function updatePosShopPublication(request: Request) {
  const body = await request.json().catch(() => null)
  const posProductId = body?.posProductId
  if (!Number.isSafeInteger(posProductId) || posProductId < 1 || posProductId > 2147483647 || typeof body?.publish !== "boolean") {
    return NextResponse.json({ error: "Invalid POS listing request." }, { status: 400 })
  }

  const { brandId, categoryId } = body
  if ([brandId, categoryId].some(id => id !== undefined && id !== null && !validId(id))) {
    return NextResponse.json({ error: "Select a valid website brand and category." }, { status: 400 })
  }

  const existing = await prisma.product.findUnique({
    where: { posProductId },
    select: { images: true, brandId: true, categoryId: true },
  })
  const [brand, category] = await Promise.all([
    validId(brandId) && brandId !== existing?.brandId
      ? prisma.brand.findUnique({ where: { id: brandId }, select: { id: true } }) : true,
    validId(categoryId) && categoryId !== existing?.categoryId
      ? prisma.category.findFirst({ where: { id: categoryId, isActive: true, isDeleted: false }, select: { id: true } }) : true,
  ])
  if (!brand || !category) return NextResponse.json({ error: "The selected website brand or category is unavailable." }, { status: 400 })

  const classification = {
    ...(brandId !== undefined ? { brandId } : {}),
    ...(existing && brandId !== undefined && brandId !== existing.brandId ? { deviceId: null } : {}),
    ...(categoryId !== undefined ? { categoryId } : {}),
    ...(existing && categoryId !== undefined && categoryId !== existing.categoryId ? { subcategoryId: null } : {}),
  }
  const conflict = () => NextResponse.json({ error: "Another listing changed during publication. Please retry." }, { status: 409 })
  const updateWhere = { posProductId, brandId: existing?.brandId, categoryId: existing?.categoryId }
  if (!body.publish && (existing || (!brandId && !categoryId))) {
    const [listing] = await prisma.product.updateManyAndReturn({
      where: updateWhere, data: { ...classification, isActive: false }, select: listingSelect,
    })
    if (existing && !listing) return conflict()
    return NextResponse.json(listing ?? { id: null, isActive: false, brandId: null, categoryId: null })
  }

  const title = typeof body.title === "string" ? body.title.trim() : ""
  const description = typeof body.description === "string" ? body.description.trim() : ""
  const images = body.images
  const path = body.categoryPath
  if (!title || title.length > 500 || description.length > 5000 ||
    !Array.isArray(images) || images.length > 4 ||
    (body.publish && (!description || images.length < 1)) ||
    !images.every(image => typeof image === "string" && (imagePath.test(image) || existing?.images.includes(image))) ||
    !Array.isArray(path) || path.length > 25 || !path.every(name => typeof name === "string" && name.length <= 250)) {
    return NextResponse.json({ error: "Publishing requires a title, public description and one to four Shop photos." }, { status: 400 })
  }

  const data = { title, description, images, posCategoryPath: path, ...classification, isActive: body.publish, isDeleted: false }
  const select = listingSelect
  const base = createSlug(title).slice(0, 100).replace(/-+$/, "")
  const readableSlug = !base || /^pos-\d+$/.test(base) ? `shop-product-${posProductId}` : base

  if (existing) {
    const [listing] = await prisma.product.updateManyAndReturn({ where: updateWhere, data, select })
    return listing ? NextResponse.json(listing) : conflict()
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = await createUniqueSlug(readableSlug, async candidate =>
      !!await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } }))
    try {
      const created = await prisma.product.create({
        data: {
          ...data, posProductId, slug,
          condition: "Confirm condition", stockStatus: "Confirm availability", shippingInfo: "",
        },
        select,
      })
      return NextResponse.json(created)
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error
      if (await prisma.product.findUnique({ where: { posProductId }, select: { id: true } })) return conflict()
    }
  }
  return NextResponse.json({ error: "Another listing changed during publication. Please retry." }, { status: 409 })
}

export async function linkExistingPosShopListing(request: Request) {
  const body = await request.json().catch(() => null)
  const { listingId, posProductId } = body ?? {}
  if (![listingId, posProductId].every(id => Number.isSafeInteger(id) && id > 0 && id <= 2147483647)) {
    return NextResponse.json({ error: "Select a valid listing and POS product." }, { status: 400 })
  }
  try {
    const listing = await prisma.product.update({
      where: { id: listingId, isDeleted: false, OR: [{ posProductId: null }, { posProductId }] },
      data: { posProductId },
      select: { id: true, posProductId: true, description: true, images: true, isActive: true },
    })
    return NextResponse.json(listing)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return NextResponse.json({ error: "This POS product is already linked to another Shop listing." }, { status: 409 })
      if (error.code === "P2025") return NextResponse.json({ error: "This listing is unavailable or already linked to a different POS product." }, { status: 409 })
    }
    throw error
  }
}
