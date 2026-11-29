import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession } from "@/lib/require-admin-session"

const clean = (value: unknown) => String(value || "").trim()
const validUsername = (value: string) => /^[a-z0-9._-]{3,40}$/.test(value)

export async function GET() {
  const auth = await requireSuperAdminSession()
  if ("response" in auth) return auth.response
  const users = await prisma.user.findMany({ orderBy: [{ role: "desc" }, { username: "asc" }], select: { id: true, username: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true } })
  return NextResponse.json({ users, currentUserId: auth.user.id })
}

export async function POST(req: Request) {
  const auth = await requireSuperAdminSession()
  if ("response" in auth) return auth.response
  const body = await req.json().catch(() => null)
  const username = clean(body?.username).toLowerCase(), name = clean(body?.name), email = clean(body?.email).toLowerCase(), password = clean(body?.password), role = clean(body?.role)
  if (!validUsername(username)) return NextResponse.json({ error: "Username must be 3–40 characters using letters, numbers, dots, dashes, or underscores." }, { status: 400 })
  if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 })
  if (!['ADMIN', 'EDITOR'].includes(role)) return NextResponse.json({ error: "Role must be Administrator or Editor." }, { status: 400 })
  try {
    const user = await prisma.user.create({ data: { username, name: name || null, email: email || null, password: await bcrypt.hash(password, 12), role: role as "ADMIN" | "EDITOR", isActive: true }, select: { id: true, username: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true } })
    return NextResponse.json({ user }, { status: 201 })
  } catch (error: any) {
    if (error?.code === "P2002") return NextResponse.json({ error: "That username or email is already in use." }, { status: 409 })
    return NextResponse.json({ error: "Unable to create user." }, { status: 500 })
  }
}

export async function PATCH(req: Request) {
  const auth = await requireSuperAdminSession()
  if ("response" in auth) return auth.response
  const body = await req.json().catch(() => null), id = Number(body?.id)
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Valid user ID is required." }, { status: 400 })
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 })
  const isSelf = target.id === auth.user.id
  if (target.role === "SUPER_ADMIN" && !isSelf) return NextResponse.json({ error: "Another super administrator cannot be modified." }, { status: 400 })
  const data: { username?: string; name?: string | null; email?: string | null; role?: "ADMIN" | "EDITOR"; isActive?: boolean; password?: string } = {}
  if (body.username !== undefined) {
    const username = clean(body.username).toLowerCase()
    if (!validUsername(username)) return NextResponse.json({ error: "Username must be 3–40 characters using letters, numbers, dots, dashes, or underscores." }, { status: 400 })
    data.username = username
  }
  if (body.name !== undefined) data.name = clean(body.name) || null
  if (body.email !== undefined) data.email = clean(body.email).toLowerCase() || null
  if (body.role !== undefined) {
    const role = clean(body.role)
    if (!['ADMIN', 'EDITOR'].includes(role)) return NextResponse.json({ error: "Role must be Administrator or Editor." }, { status: 400 })
    data.role = role as "ADMIN" | "EDITOR"
  }
  if (typeof body.isActive === "boolean") {
    if (target.role === "SUPER_ADMIN" || isSelf) return NextResponse.json({ error: "You cannot deactivate the signed-in super administrator." }, { status: 400 })
    data.isActive = body.isActive
  }
  if (body.password !== undefined) {
    const password = clean(body.password)
    if (password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 })
    if (target.role === "SUPER_ADMIN") {
      const currentPassword = clean(body.currentPassword)
      if (!currentPassword || !(await bcrypt.compare(currentPassword, target.password))) return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 })
    }
    data.password = await bcrypt.hash(password, 12)
  }
  try {
    const user = await prisma.user.update({ where: { id }, data, select: { id: true, username: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true } })
    return NextResponse.json({ user })
  } catch (error: any) {
    if (error?.code === "P2002") return NextResponse.json({ error: "That username or email is already in use." }, { status: 409 })
    return NextResponse.json({ error: "Unable to update user." }, { status: 500 })
  }
}
