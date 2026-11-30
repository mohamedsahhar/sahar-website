import "server-only"

export async function resolveShopAvailability<T extends {
  posProductId: number | null; stockStatus: string
}>(products: T[]): Promise<T[]> {
  const ids = [...new Set(products.flatMap(product => product.posProductId === null ? [] : [product.posProductId]))]
  if (!ids.length) return products

  const statuses = new Map<number, string>()
  const secret = process.env.SA7AR_WEBSITE_ADMIN_SECRET
  const origin = process.env.SA7AR_OS_ORIGIN ??
    (process.env.VERCEL_ENV === "production" ? "https://system.sa7arrepair.com" : undefined)
  if (secret && origin) {
    for (let start = 0; start < ids.length; start += 250) {
      const batch = ids.slice(start, start + 250)
      try {
        const response = await fetch(new URL("/api/shop-availability", origin), {
          method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500),
          headers: { authorization: "Bearer " + secret, "Content-Type": "application/json" },
          body: JSON.stringify({ ids: batch }),
        })
        if (!response.ok) continue
        const result = await response.json()
        for (const id of batch) {
          const status = result?.[id]
          if (status === "Available" || status === "Out of stock") statuses.set(id, status)
        }
      } catch {
        // Keep the listing browseable when POS availability cannot be verified.
      }
    }
  }

  return products.map(product => product.posProductId === null ? product : {
    ...product,
    stockStatus: statuses.get(product.posProductId) ?? "Confirm availability",
  })
}
