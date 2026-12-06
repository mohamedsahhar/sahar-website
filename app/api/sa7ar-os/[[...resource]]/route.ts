import { getPosShopPublication, linkExistingPosShopListing, updatePosShopPublication } from "@/lib/pos-shop-publication"
import { prisma } from "@/lib/prisma"
import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { websiteAdminContext } from "@/lib/sa7ar-os-website-context"
import * as product from "@/app/api/products/[id]/route"
import * as route0 from "@/app/api/brands/route"
import * as route1 from "@/app/api/devices/route"
import * as route2 from "@/app/api/categories/route"
import * as route3 from "@/app/api/subcategories/route"
import * as route4 from "@/app/api/products/route"
import * as route5 from "@/app/api/repairs/route"
import * as route6 from "@/app/api/cases/route"
import * as route7 from "@/app/api/business/route"
import * as route8 from "@/app/api/upload-image/route"
import * as route9 from "@/app/api/admin/brands/route"

const handlers: Record<string, Record<string, (request: Request) => Promise<Response | undefined>>> = {
  "pos-shop-link": { PUT: linkExistingPosShopListing },
  "pos-shop-publication": { GET: getPosShopPublication, PUT: updatePosShopPublication },
  overview: {
    async GET() {
      const [repairs, devices, brands, latest] = await Promise.all([
        prisma.repairCase.count(),
        prisma.device.count(),
        prisma.brand.count(),
        prisma.repairCase.findMany({ orderBy: { id: "desc" }, take: 5, select: { id: true, title: true } }),
      ])
      return NextResponse.json({ repairs, devices, brands, latest })
    },
  },
  "brands": { GET: route0.GET, POST: route0.POST, PUT: route0.PUT, DELETE: route0.DELETE },
  "devices": { GET: route1.GET, POST: route1.POST, PUT: route1.PUT, DELETE: route1.DELETE },
  "categories": { GET: route2.GET, POST: route2.POST, PATCH: route2.PATCH },
  "subcategories": { GET: route3.GET, POST: route3.POST, PATCH: route3.PATCH },
  "products": { GET: route4.GET, POST: route4.POST },
  "repairs": { GET: route5.GET, POST: route5.POST, PUT: route5.PUT, DELETE: route5.DELETE },
  "cases": { GET: route6.GET, POST: route6.POST },
  "business": { GET: route7.GET, POST: route7.POST },
  "upload-image": { POST: route8.POST },
  "admin/brands": { GET: route9.GET, POST: route9.POST, PUT: route9.PUT, DELETE: route9.DELETE },
}

async function dispatch(request: Request, context: { params: Promise<{ resource?: string[] }> }) {
  const expected = process.env.SA7AR_WEBSITE_ADMIN_SECRET
  const supplied = request.headers.get("authorization") ?? ""
  const token = expected ? Buffer.from("Bearer " + expected) : Buffer.alloc(0)
  const candidate = Buffer.from(supplied)
  const actor = request.headers.get("x-sa7ar-actor") ?? ""
  if (!expected || expected.length < 32 || token.length !== candidate.length ||
      !timingSafeEqual(token, candidate) || !/^\d+$/.test(actor)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const resource = (await context.params).resource ?? []
  const method = request.method
  const result = await websiteAdminContext.run({ actor }, async () => {
    if (resource.length === 2 && resource[0] === "products" && /^\d+$/.test(resource[1])) {
      if (method === "GET" && new URL(request.url).searchParams.has("delete")) {
        return NextResponse.json({ error: "Use DELETE for this operation" }, { status: 405 })
      }
      const productHandlers = { GET: product.GET, PUT: product.PUT, PATCH: product.PATCH, DELETE: product.DELETE }
      const handler = productHandlers[method as keyof typeof productHandlers]
      if (handler) return handler(request, { params: Promise.resolve({ id: resource[1] }) })
    } else {
      const path = resource.join("/")
      const handler = Object.hasOwn(handlers, path) ? handlers[path][method] : undefined
      if (handler) return handler(request)
    }
    return NextResponse.json({ error: "Unknown website operation" }, { status: 404 })
  })
  const response = result ?? NextResponse.json({ error: "Website operation failed" }, { status: 500 })
  if (method !== "GET") {
    console.info("Website Admin action", { actor, method, resource: resource.join("/"), status: response.status })
  }
  return response
}

export { dispatch as GET, dispatch as POST, dispatch as PUT, dispatch as PATCH, dispatch as DELETE }
