'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useCartItems, useCartIsOpen, useCartActions, useCartExchangeRate } from '@/stores/cart.store'
import { validateCartPricesAndStock } from '@/actions/cart.actions'
import { formatCurrency } from '@/lib/currency'
import { Button } from '@/components/ui'

interface CartDrawerProps {
  /** Tasa de fallback si el store aún no ha recibido la tasa del servidor */
  exchangeRate?: number
}

export function CartDrawer({ exchangeRate: propRate = 40 }: CartDrawerProps) {
  const items = useCartItems()
  const isOpen = useCartIsOpen()
  const { closeCart, removeItem, updateQuantity, updatePriceAndStock } = useCartActions()
  const storeRate = useCartExchangeRate()
  const [mounted, setMounted] = useState(false)

  const exchangeRate = storeRate > 0 ? storeRate : propRate

  // Hydration guard
  useEffect(() => { setMounted(true) }, [])

  // Cuando el carrito se abre, valida precios y stock en tiempo real
  useEffect(() => {
    if (!isOpen || items.length === 0) return
    const variantIds = items.map((i) => i.variantId)
    validateCartPricesAndStock(variantIds).then((result) => {
      if (!result.success || !result.data) return
      result.data.forEach((snapshot) => {
        const local = items.find((i) => i.variantId === snapshot.variantId)
        if (!local) return
        const priceDiff = Math.abs(local.priceUSD - snapshot.priceUSD) > 0.001
        const stockDiff = local.maxStock !== snapshot.stock
        if (priceDiff || stockDiff) {
          updatePriceAndStock(snapshot.variantId, snapshot.priceUSD, snapshot.stock)
        }
      })
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const subtotal    = items.reduce((acc, item) => acc + item.priceUSD * item.quantity, 0)
  const subtotalVES = subtotal * exchangeRate

  if (!mounted) return null

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-50"
          onClick={closeCart}
        />
      )}

      {/* Drawer — CSS transition only */}
      <div
        className={`
          fixed top-0 right-0 h-full w-full max-w-sm
          bg-white border-l border-black
          z-50 flex flex-col
          transition-transform duration-200 ease-linear
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/10">
          <div>
            <h2 className="text-[10px] uppercase font-bold tracking-widest text-black/40">Carrito</h2>
            <p className="text-sm font-black uppercase tracking-tight">
              {items.length === 0 ? 'Vacío' : `${items.reduce((a, i) => a + i.quantity, 0)} items`}
            </p>
          </div>
          <button
            onClick={closeCart}
            className="p-2 hover:bg-gray-100 transition-none"
            aria-label="Cerrar carrito"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <div className="w-16 h-16 bg-[#F2F2F2] flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-black/20" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="text-[10px] uppercase tracking-widest font-bold text-black/30 mb-4">
                Tu carrito está vacío
              </p>
              <Button onClick={closeCart} variant="outline" size="sm">
                Explorar Catálogo
              </Button>
            </div>
          ) : (
            <div>
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-3 px-4 py-4 border-b border-black/10 bg-white"
                >
                  {/* Thumbnail */}
                  <div className="relative w-16 h-20 shrink-0 border border-black/10 overflow-hidden bg-[#F2F2F2]">
                    <Image
                      src={item.mainImage || '/placeholder-product.jpg'}
                      alt={item.productName}
                      fill
                      onError={(e) => {
                        const target = e.target as HTMLImageElement
                        target.src = '/placeholder-product.jpg'
                      }}
                      className="object-cover"
                      sizes="64px"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/producto/${(item.categorySlug || 'general').replace(/^\/|\/$/g, '')}/${item.productSlug.replace(/^\/|\/$/g, '')}`}
                      onClick={closeCart}
                      className="text-[10px] font-bold uppercase tracking-tight truncate block hover:underline"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-[9px] text-black/40 uppercase tracking-widest mt-0.5">
                      {item.variantInfo}
                    </p>
                    <p className="text-xs font-bold mt-1">
                      {formatCurrency(item.priceUSD * exchangeRate, 'VES')}
                    </p>

                    {/* Qty controls */}
                    <div className="flex items-center gap-0 mt-2">
                      <button
                        onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                        className="w-8 h-8 border border-black flex items-center justify-center hover:bg-black hover:text-white transition-none text-sm"
                      >
                        −
                      </button>
                      <span className="w-8 h-8 flex items-center justify-center text-xs font-bold border-y border-black">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="w-8 h-8 border border-black flex items-center justify-center hover:bg-black hover:text-white transition-none text-sm disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        +
                      </button>
                      <button
                        onClick={() => removeItem(item.variantId)}
                        className="ml-3 p-1 text-black/20 hover:text-black transition-none"
                        aria-label="Eliminar"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        {items.length > 0 && (
          <div className="border-t border-black/10 px-4 py-4 space-y-3">
            {/* Subtotal */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest font-bold text-black/40">Subtotal</span>
              <span className="text-sm font-black font-mono">{formatCurrency(subtotalVES, 'VES')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[9px] uppercase tracking-widest text-black/20">USD</span>
              <span className="text-[10px] text-black/30 font-mono">${subtotal.toFixed(2)}</span>
            </div>

            {/* Checkout CTA */}
            <Link href="/checkout" onClick={closeCart}>
              <button className="w-full bg-black text-white py-4 uppercase font-bold tracking-widest text-xs hover:bg-neutral-900 transition-none mt-2">
                Proceder al Pago
              </button>
            </Link>
            <button
              onClick={closeCart}
              className="w-full py-2 text-center text-[10px] uppercase tracking-widest font-bold text-black/30 hover:text-black transition-none"
            >
              Continuar Comprando
            </button>
          </div>
        )}
      </div>
    </>
  )
}
