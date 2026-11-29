'use client'

import { useState, useTransition } from 'react'
import { ProductCard } from './ProductCard'

interface Product {
  id: string
  name: string
  slug: string
  mainImage: string
  basePriceUSD: number
  isFeatured: boolean
  category?: { name: string; slug: string } | null
  categoryName?: string
  categorySlug?: string
  variants: Array<{
    id: string
    color: string
    colorHex?: string | null
    size: string
    stock: number
    priceModifier: number
  }>
}

interface HomeProductGridProps {
  initialProducts: Product[]
  exchangeRate: number
  initialTotal: number
  pageSize?: number
  title?: string
}

export function HomeProductGrid({
  initialProducts,
  exchangeRate,
  initialTotal,
  pageSize = 8,
  title,
}: HomeProductGridProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [page, setPage] = useState(1)
  const [isPending, startTransition] = useTransition()

  const hasMore = products.length < initialTotal

  async function loadMore() {
    startTransition(async () => {
      try {
        const nextPage = page + 1
        const res = await fetch(`/api/products/homepage?page=${nextPage}&limit=${pageSize}`)
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data.products)) {
          setProducts((prev) => [...prev, ...data.products])
          setPage(nextPage)
        }
      } catch {
        // silently ignore
      }
    })
  }

  return (
    <section className="py-8 md:py-12 border-t border-[--color-border]">
      {title && (
        <div className="px-4 sm:px-6 lg:px-8 pb-8 flex items-center justify-between">
          <h2 className="text-xl md:text-3xl font-black uppercase tracking-tight text-black">
            {title}
          </h2>
          <a
            href="/catalogo"
            className="text-[10px] uppercase font-bold tracking-widest text-black/40 hover:text-black transition-colors"
          >
            Ver todo →
          </a>
        </div>
      )}

      {/* Product grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px bg-gray-200 border-t border-b border-gray-200">
        {products.map((product) => (
          <div key={product.id} className="bg-white">
            <ProductCard
              product={{
                ...product,
                category: product.category || (product.categoryName
                  ? { name: product.categoryName, slug: product.categorySlug || '' }
                  : null),
              }}
              exchangeRate={exchangeRate}
            />
          </div>
        ))}
      </div>

      {/* Load more */}
      {hasMore && (
        <div className="flex justify-center pt-8 px-4">
          <button
            onClick={loadMore}
            disabled={isPending}
            className={`
              px-10 py-3 border border-black text-black text-[11px] font-bold uppercase tracking-widest
              transition-all duration-200
              ${isPending
                ? 'opacity-50 cursor-wait'
                : 'hover:bg-black hover:text-white'
              }
            `}
          >
            {isPending ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                Cargando...
              </span>
            ) : (
              'CARGAR MÁS'
            )}
          </button>
        </div>
      )}
    </section>
  )
}
