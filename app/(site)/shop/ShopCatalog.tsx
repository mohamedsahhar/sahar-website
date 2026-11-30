import { resolveShopAvailability } from "@/lib/pos-shop-availability";
import { shopProductPath, shopVisibleProduct } from "@/lib/shop-product-path";
import Link from "next/link";
import Image from "next/image";
import { PackageSearch } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSmartSearchScore } from "@/lib/search";
import ShopFilters from "./ShopFilters";
import ShopProductsClient from "./ShopProductsClient";

export type ShopSearchParams = Promise<{
  q?: string;
  brand?: string;
  category?: string;
  subcategory?: string;
}>;

function normalizeFilter(value?: string) {
  return value?.trim() || undefined;
}

export default async function ShopCatalog({
  searchParams,
  basePath,
  eyebrow,
  title,
  clearHref,
  showFeaturedSection = false,
  routeCategorySlug,
  routeSubcategorySlug,
}: {
  searchParams: ShopSearchParams;
  basePath: string;
  eyebrow: string;
  title: string;
  clearHref: string;
  showFeaturedSection?: boolean;
  routeCategorySlug?: string;
  routeSubcategorySlug?: string;
}) {
  const filters = await searchParams;
  const query = normalizeFilter(filters.q);
  const brandSlug = normalizeFilter(filters.brand);
  const categorySlug = routeCategorySlug || normalizeFilter(filters.category);
  const subcategorySlug =
    routeSubcategorySlug || normalizeFilter(filters.subcategory);

  const posCategory = !routeCategorySlug && categorySlug?.startsWith("pos:")
  const posSubcategory = posCategory && subcategorySlug?.startsWith("pos:")
  const where = {
    ...shopVisibleProduct,
    ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    ...(categorySlug && !posCategory ? { category: { slug: categorySlug } } : {}),
    ...(subcategorySlug && !posCategory ? { subcategory: { slug: subcategorySlug } } : {}),
  };

  const [storedProducts, brands, categories, posPaths] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        brand: true,
        device: true,
        category: true,
        subcategory: true,
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    }),
   prisma.brand.findMany({
  where: {
    products: {
      some: {
        isActive: true,
        isDeleted: false,
      },
    },
  },
  orderBy: { name: "asc" },
  select: {
    id: true,
    name: true,
    slug: true,
  },
}),
    prisma.category.findMany({
      where: {
        isActive: true,
        isDeleted: false,
      },
      orderBy: { name: "asc" },
      include: {
        subcategories: {
          where: {
            isActive: true,
            isDeleted: false,
          },
          orderBy: { name: "asc" },
        },
      },
    }),
    routeCategorySlug ? Promise.resolve([]) : prisma.product.findMany({
      where: { ...shopVisibleProduct, posProductId: { not: null } },
      select: { posCategoryPath: true },
    }),
  ]);
  const posOptions = new Map<string, Set<string>>();
  for (const { posCategoryPath: [root, ...children] } of posPaths) {
    if (!root) continue;
    const paths = posOptions.get(root) ?? new Set<string>();
    if (children.length) paths.add(children.join(" / "));
    posOptions.set(root, paths);
  }
  const posFilterOptions = [...posOptions].sort(([a], [b]) => a.localeCompare(b)).map(([name, children], index) => ({
    id: -index - 1, name, slug: "pos:" + name,
    subcategories: [...children].sort((a, b) => a.localeCompare(b)).map((child, childIndex) => ({
      id: -childIndex - 1, categoryId: -index - 1, name: child, slug: "pos:" + child,
    })),
  }));
  const candidates = posCategory ? storedProducts.filter(product => {
    const [root, ...children] = product.posCategoryPath;
    return product.posProductId !== null && categorySlug === "pos:" + root &&
      (!posSubcategory || subcategorySlug === "pos:" + children.join(" / "));
  }) : storedProducts;
  const rawProducts = await resolveShopAvailability(candidates);

  const products = query
    ? rawProducts
        .map((product) => {
          const fields = [
            { value: product.title, weight: 10 },
            { value: product.brand?.name, weight: 8 },
            { value: product.device?.name, weight: 8 },
            { value: product.category?.name, weight: 6 },
            { value: product.subcategory?.name, weight: 6 },
            { value: product.posCategoryPath.join(" "), weight: 6 },
            { value: product.description, weight: 4 },
            { value: product.condition, weight: 3 },
            { value: product.stockStatus, weight: 2 },
            { value: product.colors?.join(" "), weight: 2 },
            { value: product.shippingInfo, weight: 1 },
            { value: product.seoTitle, weight: 3 },
            { value: product.seoDescription, weight: 2 },
            { value: product.slug, weight: 1 },
          ];
          const completeProductText = fields
            .map((field) => field.value)
            .filter(Boolean)
            .join(" ");
          const completeScore = getSmartSearchScore(query, completeProductText);
          const fieldScore = fields.reduce((total, field) => {
            const score = getSmartSearchScore(query, String(field.value || ""));
            return score >= 0 ? total + score * field.weight : total;
          }, 0);

          return {
            product,
            searchScore: completeScore < 0 ? -1 : completeScore + fieldScore,
          };
        })
        .filter(({ searchScore }) => searchScore >= 0)
        .sort(
          (a, b) =>
            b.searchScore - a.searchScore ||
            new Date(b.product.createdAt).getTime() -
              new Date(a.product.createdAt).getTime()
        )
        .map(({ product }) => product)
    : rawProducts;

  const showFeatured =
    showFeaturedSection &&
    !query &&
    !brandSlug &&
    !categorySlug &&
    !subcategorySlug;

  const featuredProducts = showFeatured
    ? products.filter((product) => product.featured).slice(0, 4)
    : [];

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6 pb-28 md:py-10">
      <section className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-green-700 mb-2">
              {eyebrow}
            </p>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-950">
              {title}
            </h1>
          </div>

         
        </div>
      </section>

      <ShopFilters
        brands={brands}
        categories={[...categories, ...posFilterOptions]}
        basePath={basePath}
        lockedCategory={routeCategorySlug}
        lockedSubcategory={routeSubcategorySlug}
        currentFilters={{
          q: query || "",
          brand: brandSlug || "",
          category: categorySlug || "",
          subcategory: subcategorySlug || "",
        }}
      />

      {featuredProducts.length > 0 && (
        <section className="mt-7 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-green-700">
                Featured
              </p>
              <h2 className="text-xl font-bold text-gray-950">
                Recommended products
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {featuredProducts.map((product) => {
              const productHref = shopProductPath(product);
              const primaryImage = product.images[0];

              return (
                <Link
                  key={product.id}
                  href={productHref}
                  className="group grid grid-cols-[88px_1fr] gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 transition hover:bg-white hover:shadow-sm"
                >
                  <div className="relative aspect-square overflow-hidden rounded-md bg-white">
                    {primaryImage ? (
                      <Image
                        src={primaryImage}
                        alt={product.title}
                        fill
                        sizes="88px"
                        className="object-cover transition group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                      Featured
                    </span>

                    <p className="mt-2 line-clamp-2 text-sm font-semibold text-gray-950">
                      {product.title}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {product.brand?.name ?? product.posCategoryPath.join(" / ")}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-7 mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-gray-600">
          {products.length} {products.length === 1 ? "product" : "products"}
        </p>

        {(query || brandSlug || filters.category || filters.subcategory) && (
          <Link
            href={clearHref}
            className="text-sm font-medium text-gray-900 underline underline-offset-4"
          >
            Clear filters
          </Link>
        )}
      </div>

      {products.length > 0 ? (
        <ShopProductsClient products={products} />
      ) : (
        <section className="rounded-lg border border-gray-200 bg-white px-5 py-12 text-center">
          <PackageSearch
            size={34}
            aria-hidden="true"
            className="mx-auto mb-3 text-gray-400"
          />

          <h2 className="text-lg font-semibold text-gray-950">
            No products found
          </h2>

          <p className="mt-2 text-gray-600">
            Try changing the search or filters.
          </p>
        </section>
      )}
    </main>
  );
}
