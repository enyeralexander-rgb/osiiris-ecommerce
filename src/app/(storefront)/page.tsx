import { getCategories } from '@/actions/admin.actions'
import { query } from '@/lib/db'
import { getExchangeRate } from '@/lib/currency.server'
import { getHomeSections } from '@/actions/homepage.actions'

import { HomeCarouselFullBleed } from '@/components/storefront/HomeCarouselFullBleed'
import { CategoryGrid } from '@/components/storefront/CategoryGrid'
import { HomeProductGrid } from '@/components/storefront/HomeProductGrid'
import { HomeCatalogCover } from '@/components/storefront/HomeCatalogCover'
import { HomeClickableMedia } from '@/components/storefront/HomeClickableMedia'
import { HomeEditorialGrid } from '@/components/storefront/HomeEditorialGrid'
import { HomeHeroBanner } from '@/components/storefront/HomeHeroBanner'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 8

// Renders the correct section block for each type
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SectionBlock = { type: string; key: string; node: React.ReactNode }

export default async function HomePage() {
  const [sectionsResult, categoriesResult, exchangeRate] = await Promise.all([
    getHomeSections(),
    getCategories(),
    getExchangeRate(),
  ])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sections: any[] = sectionsResult.success
    ? [...(sectionsResult.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
    : []
  const categories = categoriesResult.success ? (categoriesResult.data ?? []) : []

  // Fetch products for the grid
  const [productCountRows, initialProducts] = await Promise.all([
    query<{ total: number }>(
      `SELECT COUNT(id)::int AS total FROM "Product" WHERE "isVisible" = true`,
      []
    ),
    query<Record<string, unknown>>(
      `SELECT
         p.id, p.name, p.slug, p."mainImage",
         p."basePriceUSD"::float8 AS "basePriceUSD",
         p."isFeatured",
         c.name AS "categoryName", c.slug AS "categorySlug",
         COALESCE(
           json_agg(
             json_build_object(
               'id', v.id, 'color', v.color, 'colorHex', v."colorHex",
               'size', v.size, 'stock', v.stock,
               'priceModifier', v."priceModifier"::float8
             ) ORDER BY v.color, v.size
           ) FILTER (WHERE v.id IS NOT NULL),
           '[]'
         ) AS variants
       FROM "Product" p
       LEFT JOIN "Category" c ON c.id = p."categoryId"
       LEFT JOIN "Variant" v ON v."productId" = p.id
       WHERE p."isVisible" = true
       GROUP BY p.id, c.name, c.slug
       ORDER BY p."isFeatured" DESC, p."createdAt" DESC
       LIMIT $1 OFFSET 0`,
      [PAGE_SIZE]
    ),
  ])

  const totalProducts = productCountRows[0]?.total ?? 0

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mappedProducts = (initialProducts as any[]).map((p) => ({
    ...p,
    basePriceUSD: Number(p.basePriceUSD),
    category: p.categoryName
      ? { name: p.categoryName as string, slug: (p.categorySlug as string) || '' }
      : null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    variants: Array.isArray(p.variants) ? p.variants.map((v: any) => ({
      ...v,
      priceModifier: Number(v.priceModifier),
    })) : [],
  }))

  // Build section blocks in DB-defined sort order
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sectionBlocks: SectionBlock[] = sections
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((s: any) => s.enabled)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((s: any): SectionBlock | null => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cfg: any = s.config ?? {}

      switch (s.type) {
        case 'hero_banner': {
          if (!cfg.imageUrl) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <HomeHeroBanner
                imageUrl={cfg.imageUrl as string}
                alt={cfg.imageAlt as string | undefined}
                ctaText={cfg.ctaText as string | undefined}
                ctaUrl={cfg.ctaUrl as string | undefined}
              />
            ),
          }
        }

        case 'carousel_fullbleed': {
          const images = Array.isArray(cfg.images) ? cfg.images : []
          if (images.length === 0) return null
          return {
            type: s.type,
            key: s.id,
            node: <HomeCarouselFullBleed images={images} />,
          }
        }

        case 'category_grid': {
          if (categories.length === 0) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <section className="border-t border-black/8">
                <div className="px-6 py-8 flex items-center justify-between border-b border-black/8">
                  <h2 className="text-lg md:text-2xl font-black uppercase tracking-tight">
                    {(cfg.sectionTitle as string) || 'Categorías'}
                  </h2>
                  <a
                    href="/catalogo"
                    className="text-[10px] uppercase font-bold tracking-widest text-black/40 hover:text-black transition-colors"
                  >
                    Ver todo →
                  </a>
                </div>
                <CategoryGrid categories={categories} />
              </section>
            ),
          }
        }

        case 'product_slider': {
          if (mappedProducts.length === 0) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <HomeProductGrid
                initialProducts={mappedProducts}
                exchangeRate={exchangeRate}
                initialTotal={totalProducts}
                pageSize={PAGE_SIZE}
                title={(cfg.sectionTitle as string) || 'Productos'}
              />
            ),
          }
        }

        case 'catalog_cover': {
          if (!cfg.coverImageUrl) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <HomeCatalogCover
                imageUrl={cfg.coverImageUrl as string}
                alt={cfg.coverAlt as string | undefined}
              />
            ),
          }
        }

        case 'clickable_media': {
          if (!cfg.mediaUrl) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <HomeClickableMedia
                mediaUrl={cfg.mediaUrl as string}
                alt={cfg.mediaAlt as string | undefined}
                linkUrl={cfg.mediaLinkUrl as string | undefined}
                isExternal={cfg.mediaIsExternal as boolean | undefined}
                ctaText={cfg.mediaCta as string | undefined}
              />
            ),
          }
        }

        case 'editorial_grid': {
          const items = Array.isArray(cfg.items) ? cfg.items : []
          if (items.length === 0) return null
          return {
            type: s.type,
            key: s.id,
            node: (
              <HomeEditorialGrid
                layout={(cfg.layout as 'symmetric' | 'asymmetric') || 'symmetric'}
                items={items}
              />
            ),
          }
        }

        default:
          return null
      }
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter(Boolean) as any[]

  return (
    <main
      className="min-h-screen bg-white overflow-x-hidden"
      style={{ willChange: 'auto' }}
    >
      {sectionBlocks.map((block) => (
        <div key={block.key} style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}>
          {block.node}
        </div>
      ))}
    </main>
  )
}
