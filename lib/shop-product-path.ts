type ProductPath = {
  slug: string
  category?: { slug: string } | null
  subcategory?: { slug: string } | null
}

export const shopVisibleProduct = {
  isActive: true,
  isDeleted: false,
  AND: [
    { OR: [{ categoryId: null }, { category: { isActive: true, isDeleted: false } }] },
    { OR: [{ subcategoryId: null }, { subcategory: { isActive: true, isDeleted: false } }] },
  ],
}

export function shopProductPath(product: ProductPath) {
  const category = product.category?.slug ?? "_unclassified"
  const subcategory = product.subcategory?.slug ?? "_all"
  return "/shop/" + [category, subcategory, product.slug].map(encodeURIComponent).join("/")
}
