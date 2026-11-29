'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui'

interface Category {
  id: string
  name: string
  slug: string
}

interface CatalogFiltersProps {
  categories: Category[]
}

export function CatalogFilters({ categories }: CatalogFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  const currentCategory = searchParams.get('categoria')
  const currentMinPrice = searchParams.get('minPrice')
  const currentMaxPrice = searchParams.get('maxPrice')

  const [minPrice, setMinPrice] = useState(currentMinPrice || '')
  const [maxPrice, setMaxPrice] = useState(currentMaxPrice || '')

  const applyFilters = () => {
    const params = new URLSearchParams()
    if (currentCategory) params.set('categoria', currentCategory)
    if (minPrice) params.set('minPrice', minPrice)
    if (maxPrice) params.set('maxPrice', maxPrice)
    router.push(`/catalogo?${params.toString()}`)
    setIsMobileOpen(false)
  }

  const clearFilters = () => {
    setMinPrice('')
    setMaxPrice('')
    router.push('/catalogo')
    setIsMobileOpen(false)
  }

  const selectCategory = (slug: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (slug) {
      params.set('categoria', slug)
    } else {
      params.delete('categoria')
    }
    router.push(`/catalogo?${params.toString()}`)
  }

  const FilterContent = () => (
    <div className="space-y-6">
      {/* Categories */}
      <div>
        <h3 className="text-[10px] uppercase tracking-widest font-bold text-black/50 mb-3">
          Categorías
        </h3>
        <div className="flex flex-col gap-0.5">
          <button
            onClick={() => selectCategory(null)}
            className={`w-full text-left px-3 py-2 text-xs uppercase tracking-widest font-bold transition-none ${
              !currentCategory
                ? 'bg-black text-white'
                : 'bg-transparent text-black hover:bg-gray-100'
            }`}
          >
            Todas
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => selectCategory(category.slug)}
              className={`w-full text-left px-3 py-2 text-xs uppercase tracking-widest font-bold transition-none ${
                currentCategory === category.slug
                  ? 'bg-black text-white'
                  : 'bg-transparent text-black hover:bg-gray-100'
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-[10px] uppercase tracking-widest font-bold text-black/50 mb-3">
          Precio (USD)
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Mín"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-full px-3 py-2 text-xs input-flat"
          />
          <span className="text-black/30 shrink-0">—</span>
          <input
            type="number"
            placeholder="Máx"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-3 py-2 text-xs input-flat"
          />
        </div>
        <Button onClick={applyFilters} size="sm" className="w-full mt-3">
          Aplicar
        </Button>
      </div>

      {/* Clear */}
      {(currentCategory || currentMinPrice || currentMaxPrice) && (
        <button
          onClick={clearFilters}
          className="w-full py-2 text-center text-xs uppercase tracking-widest font-bold text-black/40 hover:text-black transition-none"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  )

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block bg-white border border-gray-200 p-6 sticky top-28">
        <FilterContent />
      </div>

      {/* Mobile trigger */}
      <div className="lg:hidden">
        <Button
          onClick={() => setIsMobileOpen(true)}
          variant="secondary"
          className="w-full"
        >
          <svg className="w-4 h-4 mr-2 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          Filtros
        </Button>
      </div>

      {/* Mobile Drawer (CSS-only, no framer-motion dependency) */}
      {isMobileOpen && (
        <>
          {/* Backdrop */}
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-40"
            onClick={() => setIsMobileOpen(false)}
          />
          {/* Panel */}
          <div className="lg:hidden fixed top-0 left-0 h-full w-full max-w-xs bg-white z-50 p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-bold uppercase tracking-widest">Filtros</h2>
              <button
                onClick={() => setIsMobileOpen(false)}
                className="p-2 hover:bg-gray-100 transition-none"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <FilterContent />
          </div>
        </>
      )}
    </>
  )
}
