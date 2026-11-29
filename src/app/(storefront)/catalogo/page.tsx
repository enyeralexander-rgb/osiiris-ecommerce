import { Suspense } from 'react'
import { Metadata } from 'next'
import { getProducts } from '@/actions/product.actions'
import { getCategories } from '@/actions/admin.actions'
import { getExchangeRate } from '@/lib/currency.server'
import { ProductCard } from '@/components/storefront/ProductCard'
import { CatalogFilters } from '@/components/storefront/CatalogFilters'
import { ensureInventoryIntegrity } from '@/lib/inventory'

export const metadata: Metadata = {
  title: 'Catálogo de Ropa | OSIIRIS',
  description: 'Explora todo el catálogo de ropa de OSIIRIS. Vestidos, blusas, pantalones, faldas y más. Moda venezolana con envíos a todo el país.',
  keywords: ['catálogo ropa Venezuela', 'vestidos Venezuela', 'blusas Venezuela', 'moda mujer Venezuela', 'OSIIRIS catálogo'],
  alternates: {
    canonical: 'https://osiiris.com/catalogo',
  },
  openGraph: {
    title: 'Catálogo de Ropa | OSIIRIS',
    description: 'Explora todo el catálogo de ropa de OSIIRIS. Moda venezolana con envíos a todo el país.',
    url: 'https://osiiris.com/catalogo',
    type: 'website',
  },
}

interface CatalogoPageProps {
  searchParams: Promise<{
    categoria?: string
    minPrice?: string
    maxPrice?: string
    page?: string
  }>
}

export default async function CatalogoPage({ searchParams }: CatalogoPageProps) {
  const params = await searchParams

  // Lazy cleanup for expired stock reservations
  await ensureInventoryIntegrity().catch((e: Error) => console.error(e))

  // First get categories to find the ID from slug
  const categoriesResult = await getCategories()
  const categories = categoriesResult.data || []
  
  // Find category ID by slug
  const selectedCategory = params.categoria 
    ? categories.find(c => c.slug === params.categoria) 
    : null
  
  const [productsResult, exchangeRate] = await Promise.all([
    getProducts({
      isVisible: true,
      categoryId: selectedCategory?.id || undefined, // Pass ID, not slug
      minPrice: params.minPrice ? parseFloat(params.minPrice) : undefined,
      maxPrice: params.maxPrice ? parseFloat(params.maxPrice) : undefined,
      page: params.page ? parseInt(params.page) : 1,
      limit: 12,
    }),
    getExchangeRate(),
  ])

  const rawProducts = productsResult.data?.products || []
  const pagination = productsResult.data?.pagination
  // categories already defined above

  // Serialize Decimal fields for Client Components
  const products = rawProducts.map((product) => ({
    ...product,
    basePriceUSD: Number(product.basePriceUSD),
    variants: product.variants?.map((variant) => ({
      ...variant,
      priceModifier: variant.priceModifier ? Number(variant.priceModifier) : 0,
    })) || [],
  }))

  return (
    <div className="max-w-screen-2xl mx-auto">
      <div className="flex flex-col lg:flex-row gap-0">
        {/* Filters Sidebar */}
        <aside className="lg:w-56 xl:w-64 shrink-0 px-4 md:px-6 pt-6 pb-2 lg:py-8">
          <Suspense fallback={<div className="skeleton-shimmer h-80" />}>
            <CatalogFilters categories={categories.filter(c => (c._count?.products || 0) > 0)} />
          </Suspense>
        </aside>

        {/* Products column */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-gray-200">
            <div>
              <h1 className="text-sm font-bold uppercase tracking-widest">Catálogo</h1>
              <p className="text-[10px] text-black/40 uppercase tracking-widest mt-0.5">
                {pagination?.total || 0} productos
              </p>
            </div>
          </div>

          {/* Products */}
          {products.length === 0 ? (
            <div className="px-4 md:px-6 py-20 text-center border-t border-gray-200">
              <div className="w-12 h-12 mx-auto mb-4 bg-[#F2F2F2] flex items-center justify-center">
                <svg className="w-6 h-6 text-black/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <h3 className="text-xs font-bold uppercase tracking-widest mb-1">Sin resultados</h3>
              <p className="text-[10px] text-black/40 uppercase tracking-widest">
                No hay productos con los filtros seleccionados.
              </p>
            </div>
          ) : (
            <>
              {/* Hairline grid — children bg-white, parent bg-gray-200 creates 1px lines */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px bg-gray-200 border-y border-gray-200">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    exchangeRate={exchangeRate}
                  />
                ))}
              </div>

              {/* Pagination */}
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-1 border-t border-gray-200 py-6">
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((page) => (
                    <a
                      key={page}
                      href={`?page=${page}${params.categoria ? `&categoria=${params.categoria}` : ''}`}
                      className={`
                        w-9 h-9 flex items-center justify-center text-xs font-bold uppercase tracking-widest transition-none
                        ${page === pagination.page
                          ? 'bg-black text-white'
                          : 'bg-transparent text-black hover:bg-gray-100'
                        }
                      `}
                    >
                      {page}
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
