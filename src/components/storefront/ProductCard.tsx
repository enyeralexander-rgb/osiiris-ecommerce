'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { formatCurrency } from '@/lib/currency'
import { useCartStore } from '@/stores/cart.store'
import { toast } from 'sonner'
import { useSession } from 'next-auth/react'

interface ProductCardProps {
  product: {
    id: string
    name: string
    slug: string
    mainImage: string
    basePriceUSD: number | { toString: () => string }
    category?: { name: string; slug: string } | null
    variants: Array<{
      id: string
      color: string
      colorHex?: string | null
      size: string
      stock: number
      priceModifier: number | { toString: () => string }
    }>
  }
  exchangeRate?: number
  index?: number
}

export function ProductCard({ product, exchangeRate = 40 }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const addItem = useCartStore((state) => state.addItem)
  const { data: session } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const callbackUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`

  const basePrice = Number(product.basePriceUSD)
  const priceVES = basePrice * exchangeRate

  const colors = [...new Set(product.variants.map(v => v.color))]
  const hasStock = product.variants.some(v => v.stock > 0)

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!session?.user) {
      toast.error('Inicia sesión para agregar al carrito')
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`)
      return
    }

    const variant = product.variants.find(v => v.stock > 0)
    if (!variant) {
      toast.error('Producto sin stock')
      return
    }

    addItem({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      categorySlug: product.category?.slug || 'general',
      mainImage: product.mainImage,
      variantInfo: `${variant.color} / ${variant.size}`,
      color: variant.color,
      size: variant.size,
      priceUSD: basePrice + Number(variant.priceModifier),
      maxStock: variant.stock,
    })

    toast.success('Añadido al carrito')
  }

  return (
    <Link
      href={`/producto/${(product.category?.slug || 'general').replace(/^\/|\/$/g, '')}/${product.slug.replace(/^\/|\/$/g, '')}`}
      className="block bg-white w-full h-full"
    >
      <article
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group bg-white w-full h-full flex flex-col"
      >
        {/* Image Container */}
        <div className={`aspect-4/5 w-full relative overflow-hidden bg-[#F2F2F2] ${!isLoaded ? 'skeleton-shimmer' : ''}`}>
          <Image
            src={product.mainImage || '/placeholder-product.jpg'}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            onLoad={() => setIsLoaded(true)}
            onError={(e) => {
              const target = e.target as HTMLImageElement
              target.src = '/placeholder-product.jpg'
            }}
            className={`object-cover transition-none ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          />

          {/* Desktop Quick-Add — visible on hover only */}
          <button
            onClick={handleQuickAdd}
            disabled={!hasStock}
            className={`
              absolute bottom-0 left-0 right-0 w-full py-3
              hidden md:flex items-center justify-center
              bg-black text-white text-[10px] font-bold uppercase tracking-widest
              transition-none z-20
              ${hasStock ? 'hover:bg-neutral-800' : 'opacity-60 cursor-not-allowed'}
              ${isHovered ? 'opacity-100' : 'opacity-0'}
            `}
          >
            {hasStock ? 'AÑADIR' : 'SIN STOCK'}
          </button>

          {/* Color swatches */}
          {colors.length > 1 && (
            <div className="absolute top-2 left-2 flex gap-1">
              {colors.slice(0, 4).map((color) => {
                const variant = product.variants.find(v => v.color === color)
                return (
                  <div
                    key={color}
                    className="w-3 h-3 rounded-none border border-white/80"
                    style={{ backgroundColor: variant?.colorHex || '#888' }}
                    title={color}
                  />
                )
              })}
              {colors.length > 4 && (
                <span className="text-[9px] text-white font-bold leading-3">+{colors.length - 4}</span>
              )}
            </div>
          )}

          {/* Out of stock badge */}
          {!hasStock && (
            <div className="absolute top-2 right-2 px-2 py-0.5 bg-white border border-black text-black text-[9px] font-bold uppercase tracking-widest">
              AGOTADO
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="p-3 flex flex-col gap-1">
          {product.category && (
            <p className="text-[9px] text-black/40 uppercase tracking-widest font-bold truncate">
              {product.category.name}
            </p>
          )}
          <h3 className="text-[10px] md:text-xs font-bold uppercase text-black truncate">
            {product.name}
          </h3>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs md:text-sm font-bold text-black">
              {formatCurrency(priceVES, 'VES')}
            </span>
            {/* Mobile-only: + icon */}
            <button
              onClick={handleQuickAdd}
              disabled={!hasStock}
              aria-label="Añadir al carrito"
              className="md:hidden w-7 h-7 flex items-center justify-center bg-black text-white disabled:bg-black/30 shrink-0"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="square" strokeLinejoin="miter" d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        </div>
      </article>
    </Link>
  )
}
