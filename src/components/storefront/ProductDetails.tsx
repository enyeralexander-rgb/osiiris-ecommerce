'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { useCartStore } from '@/stores/cart.store'
import { toast } from 'sonner'
import { useSession } from 'next-auth/react'
import { addToWishlist, removeFromWishlist } from '@/actions/wishlist.actions'
import { ProductGallery } from './ProductGallery'

interface Variant {
  id: string
  sku: string
  color: string
  colorHex: string | null
  size: string
  stock: number
  imageUrls: string[]
  priceModifier: number | { toString: () => string }
  isActive: boolean
}

interface Product {
  id: string
  name: string
  slug: string
  description: string
  mainImage: string
  imageUrls: string[]
  basePriceUSD: number | { toString: () => string }
  category: { id: string; name: string; slug: string } | null
  variants: Variant[]
}

interface ProductDetailsProps {
  product: Product
  exchangeRate: number
  /** Número de WhatsApp desde SystemSettings (SSOT). Oculta el botón si es null. */
  whatsappNumber: string | null
  /** ID del item en la wishlist del usuario, si ya está añadido */
  wishlistItemId?: string | null
}

export function ProductDetails({
  product,
  exchangeRate,
  whatsappNumber,
  wishlistItemId = null,
}: ProductDetailsProps) {
  const hasSingleVariant = product.variants.length === 1;
  const singleVariant = hasSingleVariant ? product.variants[0] : null;
  const isSimpleProduct = singleVariant && (singleVariant.size === 'Única' || singleVariant.color === 'Default');

  const [selectedColor, setSelectedColor] = useState<string | null>(
    isSimpleProduct && singleVariant ? singleVariant.color : null
  )
  const [selectedSize, setSelectedSize] = useState<string | null>(
    isSimpleProduct && singleVariant ? singleVariant.size : null
  )
  const [quantity, setQuantity] = useState(1)
  const [showSizeGuide, setShowSizeGuide] = useState(false)


  // ── Wishlist optimistic state ──
  const [isInWishlist, setIsInWishlist] = useState(!!wishlistItemId)
  const [currentWishlistItemId, setCurrentWishlistItemId] = useState<string | null>(wishlistItemId)
  const [isWishlistLoading, setIsWishlistLoading] = useState(false)

  const addItem = useCartStore((state) => state.addItem)
  const { data: session } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const callbackUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`

  // Get unique colors
  const colors = useMemo(() => {
    const colorMap = new Map<string, { color: string; colorHex: string | null; images: string[] }>()
    product.variants.forEach((v) => {
      if (!colorMap.has(v.color)) {
        colorMap.set(v.color, { color: v.color, colorHex: v.colorHex, images: v.imageUrls })
      }
    })
    return Array.from(colorMap.values())
  }, [product.variants])

  // Get available sizes for selected color
  const availableSizes = useMemo(() => {
    if (!selectedColor) return []
    return product.variants
      .filter((v) => v.color === selectedColor && v.isActive)
      .map((v) => ({ size: v.size, stock: v.stock }))
  }, [product.variants, selectedColor])

  // Get selected variant
  const selectedVariant = useMemo(() => {
    if (!selectedColor || !selectedSize) return null
    return product.variants.find(
      (v) => v.color === selectedColor && v.size === selectedSize
    )
  }, [product.variants, selectedColor, selectedSize])

  // Calculate price
  const basePrice = Number(product.basePriceUSD)
  const priceModifier = selectedVariant ? Number(selectedVariant.priceModifier) : 0
  const finalPrice = basePrice + priceModifier
  const priceVES = finalPrice * exchangeRate

  // Get gallery images
  const galleryImages = useMemo(() => {
    // 1. mainImage
    const images = [product.mainImage]
    // 2. Product level imageUrls
    if (product.imageUrls && product.imageUrls.length) {
      images.push(...product.imageUrls)
    }
    // 3. Variant level imageUrls
    if (selectedColor) {
      const colorVariant = product.variants.find((v) => v.color === selectedColor)
      if (colorVariant?.imageUrls.length) {
        images.push(...colorVariant.imageUrls)
      }
    }
    return Array.from(new Set(images.filter(Boolean))) // remove duplicates if any
  }, [product.mainImage, product.imageUrls, product.variants, selectedColor])

  // The horizontal scroll intervals are deleted

  const handleAddToCart = () => {
    if (!session?.user) {
      toast.error('Inicia sesión para agregar al carrito')
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`)
      return
    }

    if (!selectedVariant) {
      toast.error('Selecciona color y talla')
      return
    }

    if (selectedVariant.stock < quantity) {
      toast.error('Stock insuficiente')
      return
    }

    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      categorySlug: product.category?.slug || 'general',
      mainImage: product.mainImage,
      variantInfo: `${selectedVariant.color} / ${selectedVariant.size}`,
      color: selectedVariant.color,
      size: selectedVariant.size,
      priceUSD: finalPrice,
      maxStock: selectedVariant.stock,
      quantity,
    })

    toast.success('Añadido al carrito')
  }

  /**
   * Wishlist toggle — Estado optimista:
   * 1. Invierte visualmente el corazón de inmediato (optimistic)
   * 2. Llama al Server Action
   * 3. Si falla → revierte + toast de error
   */
  const handleWishlistToggle = async () => {
    if (!session?.user) {
      toast.error('Inicia sesión para guardar en tu wishlist')
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`)
      return
    }

    // Guarda estado anterior por si hay que revertir
    const previousState = isInWishlist
    const previousItemId = currentWishlistItemId

    // ── Optimistic update ──
    setIsInWishlist(!isInWishlist)
    setIsWishlistLoading(true)

    try {
      if (previousState && previousItemId) {
        // Estaba en wishlist → quitar
        const result = await removeFromWishlist(previousItemId)
        if (!result.success) throw new Error(result.error || 'Error al quitar de wishlist')
        setCurrentWishlistItemId(null)
        toast.success('Quitado de tu wishlist', {
          style: { background: '#000', color: '#fff', borderRadius: '0' },
        })
      } else {
        // No estaba → agregar
        const result = await addToWishlist({
          productId: product.id,
          variantId: selectedVariant?.id ?? undefined,
          quantity: 1,
          priority: 0,
        })
        if (!result.success) throw new Error(result.error || 'Error al agregar a wishlist')

        // result.data puede traer el nuevo itemId; si no, dejamos null y se actualizará en el próximo load
        const newItemId = (result as { success: boolean; data?: { id?: string }; error?: string }).data?.id ?? null
        setCurrentWishlistItemId(newItemId)
        toast.success('Guardado en tu wishlist', {
          style: { background: '#000', color: '#fff', borderRadius: '0' },
        })
      }
    } catch (err) {
      // ── Revertir estado optimista ──
      setIsInWishlist(previousState)
      setCurrentWishlistItemId(previousItemId)
      toast.error(err instanceof Error ? err.message : 'Error con la wishlist', {
        style: { background: '#000', color: '#fff', borderRadius: '0' },
      })
    } finally {
      setIsWishlistLoading(false)
    }
  }

  const whatsappMessage = encodeURIComponent(
    `¡Hola! Me interesa el producto "${product.name}"${selectedColor ? ` en color ${selectedColor}` : ''}${selectedSize ? `, talla ${selectedSize}` : ''}. ¿Está disponible?`
  )

  return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-start">
      {/* Bershka-style Carousel (Left/Top) */}
      <div className="w-full lg:w-3/5 overflow-hidden">
        <ProductGallery images={galleryImages} productName={product.name} />
      </div>

      {/* Product Info (Right Column, Sticky) */}
      <div className="w-full lg:w-2/5 space-y-6 lg:sticky lg:top-24 self-start pb-20">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-[--color-muted]">
          <Link href="/" className="hover:text-[--color-accent]">Inicio</Link>
          <span>/</span>
          <Link href="/catalogo" className="hover:text-[--color-accent]">Catálogo</Link>
          {product.category && (
            <>
              <span>/</span>
              <Link
                href={`/catalogo/${(product.category.slug).replace(/^\/|\/$/g, '')}`}
                className="hover:text-[--color-accent]"
              >
                {product.category.name}
              </Link>
            </>
          )}
        </nav>

        {/* Title & Price */}
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-sans uppercase tracking-tight text-black">{product.name}</h1>
          <div className="flex items-baseline gap-3 mt-2">
            <span className="text-xl md:text-2xl font-bold font-sans tracking-widest text-black">
              {formatCurrency(priceVES, 'VES')}
            </span>
          </div>
        </div>

        {!isSimpleProduct && (
          <>
            {/* Color Selector */}
            <div>
          <div className="flex items-center justify-between mb-3">
            <span className="font-medium">
              Color: {selectedColor || 'Selecciona'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            {colors.map(({ color, colorHex }) => (
              <button
                key={color}
                onClick={() => {
                  setSelectedColor(color)
                  setSelectedSize(null)
                }}
                className={`
                  relative w-8 h-8 rounded-none border border-black/20
                  ${selectedColor === color ? 'border-2 border-black' : 'hover:border-black/50'}
                `}
                style={{ backgroundColor: colorHex || '#888' }}
                title={color}
              />
            ))}
          </div>
        </div>

        {/* Size Selector */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="font-medium">
              Talla: {selectedSize || 'Selecciona'}
            </span>
            <button
              onClick={() => setShowSizeGuide(true)}
              className="text-sm text-[--color-accent] hover:underline"
            >
              ¿Cuál es mi talla?
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableSizes.length === 0 ? (
              <p className="text-sm text-[--color-muted]">
                Selecciona un color primero
              </p>
            ) : (
              availableSizes.map(({ size, stock }) => (
                <button
                  key={size}
                  onClick={() => stock > 0 && setSelectedSize(size)}
                  disabled={stock === 0}
                  className={`
                    px-4 py-2 rounded-none font-bold uppercase tracking-wider text-xs border
                    ${selectedSize === size
                      ? 'bg-black text-white border-black'
                      : stock > 0
                        ? 'bg-transparent border-black/20 hover:border-black text-black'
                        : 'bg-black/5 border-transparent text-black/30 line-through cursor-not-allowed'
                    }
                  `}
                >
                  {size}
                  {stock > 0 && stock < 3 && (
                    <span className="ml-1 text-xs text-[--color-warning]">
                      ({stock})
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
        </>
        )}

        {/* Quantity */}
        <div>
          <span className="font-medium block mb-3">Cantidad</span>
          <div className="flex items-center gap-4">
            <div className="flex items-center bg-black/5 rounded-none">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-l-xl transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </button>
              <span className="w-12 text-center font-medium">{quantity}</span>
              <button
                onClick={() => setQuantity(Math.min(selectedVariant?.stock || 10, quantity + 1))}
                className="w-10 h-10 flex items-center justify-center hover:bg-black/5 rounded-r-xl transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
            </div>
            {selectedVariant && (
              <span className="text-sm text-[--color-muted]">
                {selectedVariant.stock} disponibles
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 pt-4">
          <Button
            size="lg"
            onClick={handleAddToCart}
            disabled={!selectedVariant || selectedVariant.stock === 0}
            className="w-full"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            Añadir al Carrito
          </Button>
          <div className="flex gap-3">
            {/* Wishlist — Estado optimista: corazón se llena inmediatamente al hacer click */}
            <Button
              variant="secondary"
              className="flex-1"
              onClick={handleWishlistToggle}
              disabled={isWishlistLoading}
              id="wishlist-btn"
            >
              <svg
                className="w-5 h-5 mr-2 transition-all duration-200"
                fill={isInWishlist ? 'currentColor' : 'none'}
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              {isWishlistLoading ? '…' : isInWishlist ? 'En Wishlist' : 'Wishlist'}
            </Button>
            {/* WhatsApp — SSOT: solo si whatsappNumber está definido en SystemSettings */}
            {whatsappNumber && (
              <a
                href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${whatsappMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button variant="secondary" className="w-full">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  WhatsApp
                </Button>
              </a>
            )}
          </div>
        </div>

        {/* Description */}
        <div className="pt-6 border-t border-black/10">
          <h2 className="font-semibold mb-3">Descripción</h2>
          <p className="text-[--color-muted] whitespace-pre-line">
            {product.description}
          </p>
        </div>
      </div>

      {/* Size Guide Modal */}
      <AnimatePresence>
        {showSizeGuide && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSizeGuide(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg glass-panel rounded-none p-6 z-50"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold">Guía de Tallas</h3>
                <button
                  onClick={() => setShowSizeGuide(false)}
                  className="p-2 hover:bg-black/5 rounded-none transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-black/10">
                      <th className="py-2 text-left">Talla</th>
                      <th className="py-2 text-center">Pecho (cm)</th>
                      <th className="py-2 text-center">Cintura (cm)</th>
                      <th className="py-2 text-center">Cadera (cm)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { size: 'XS', chest: '80-84', waist: '60-64', hip: '86-90' },
                      { size: 'S', chest: '84-88', waist: '64-68', hip: '90-94' },
                      { size: 'M', chest: '88-92', waist: '68-72', hip: '94-98' },
                      { size: 'L', chest: '92-96', waist: '72-76', hip: '98-102' },
                      { size: 'XL', chest: '96-100', waist: '76-80', hip: '102-106' },
                    ].map((row) => (
                      <tr key={row.size} className="border-b border-black/5">
                        <td className="py-3 font-medium">{row.size}</td>
                        <td className="py-3 text-center text-[--color-muted]">{row.chest}</td>
                        <td className="py-3 text-center text-[--color-muted]">{row.waist}</td>
                        <td className="py-3 text-center text-[--color-muted]">{row.hip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-[--color-muted] mt-4">
                * Las medidas son aproximadas y pueden variar según el modelo.
              </p>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
