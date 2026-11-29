'use client'

import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { usePOSStore } from '@/stores/pos.store'
import {
  searchPOSProducts,
  openCashShift,
  closeCashShift,
  getActiveCashShift,
  addSaleToShift,
} from '@/actions/pos.actions'
import type { POSVariant } from '@/stores/pos.store'
import { POSNotifications } from './POSNotifications'

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtUSD(n: number) {
  return `$${n.toFixed(2)}`
}

// ── Componente principal ──────────────────────────────────────────────────────

export function POSTerminal({ exchangeRate, enabledMethods }: { exchangeRate: number, enabledMethods: string[] }) {
  const {
    currentShift,
    lineItems,
    searchQuery,
    searchResults,
    openShift,
    closeShift,
    addLineItem,
    removeLineItem,
    updateLineQty,
    clearSale,
    setSearchQuery,
    setSearchResults,
    setExchangeRate,
    getSubtotalUSD,
    getSubtotalVES,
    getItemCount,
  } = usePOSStore()

  const [isLoadingShift, setIsLoadingShift] = useState(true)
  const [isSearching, setIsSearching] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [finalAmount, setFinalAmount] = useState('')
  const [openAmount, setOpenAmount] = useState('')
  const [showOpenShift, setShowOpenShift] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState(enabledMethods[0] || 'Efectivo')

  // Inicializar tasa y turno activo
  useEffect(() => {
    setExchangeRate(exchangeRate)
    ;(async () => {
      const result = await getActiveCashShift()
      if (result.success && result.data) {
        openShift({
          id: result.data.id,
          startTime: result.data.startTime.toString(),
          initialAmount: result.data.initialAmount,
          totalSales: result.data.totalSales,
          status: result.data.status,
        })
      }
      setIsLoadingShift(false)
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeRate])

  // Búsqueda con debounce 300ms
  const doSearch = useCallback(
    async (q: string) => {
      if (q.length < 2) { setSearchResults([]); return }
      setIsSearching(true)
      const res = await searchPOSProducts(q)
      setSearchResults(res.data ?? [])
      setIsSearching(false)
    },
    [setSearchResults]
  )

  useEffect(() => {
    const t = setTimeout(() => doSearch(searchQuery), 300)
    return () => clearTimeout(t)
  }, [searchQuery, doSearch])

  // Abrir turno
  const handleOpenShift = async () => {
    const amount = parseFloat(openAmount) || 0
    setIsProcessing(true)
    const res = await openCashShift(amount)
    if (res.success && res.data) {
      openShift({
        id: res.data.id,
        startTime: res.data.startTime.toString(),
        initialAmount: res.data.initialAmount,
        totalSales: res.data.totalSales,
        status: 'OPEN',
      })
      toast.success('Turno de caja abierto')
      setShowOpenShift(false)
      setOpenAmount('')
    } else {
      toast.error(res.error || 'Error al abrir turno')
    }
    setIsProcessing(false)
  }

  // Cerrar turno
  const handleCloseShift = async () => {
    if (!currentShift) return
    const amount = parseFloat(finalAmount) || 0
    setIsProcessing(true)
    const res = await closeCashShift(currentShift.id, amount)
    if (res.success) {
      closeShift()
      toast.success('Turno cerrado correctamente')
      setShowCloseModal(false)
      setFinalAmount('')
    } else {
      toast.error(res.error || 'Error al cerrar turno')
    }
    setIsProcessing(false)
  }

  // Finalizar venta — v2.1: descuenta stock atómicamente en el servidor
  const handleFinalizeSale = async () => {
    if (lineItems.length === 0) return
    if (!currentShift) { toast.error('Abre un turno de caja primero'); return }
    setIsProcessing(true)
    try {
      const total = getSubtotalUSD()
      const posItems = lineItems.map(l => ({
        variantId: l.variant.variantId,
        quantity: l.quantity,
        priceUSD: l.variant.priceUSD,
      }))
      // v2.1: addSaleToShift descuenta stock atómicamente con FOR UPDATE SKIP LOCKED
      const res = await addSaleToShift(currentShift.id, total, posItems, paymentMethod)
      if (res.success) {
        clearSale()
        toast.success(`Venta registrada: ${fmtUSD(total)}`)
      } else {
        toast.error(res.error || 'Error al procesar la venta')
      }
    } catch (err) {
      console.error(err)
      toast.error('Error al procesar la venta')
    }
    setIsProcessing(false)
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (isLoadingShift) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      {/* Notificaciones POS en tiempo cuasi-real */}
      <POSNotifications />

      {/* ── Panel izquierdo: Búsqueda y productos ── */}
      <div className="flex-1 flex flex-col border-r border-black/10">

        {/* Header POS */}
        <div className="border-b border-black/10 px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight uppercase">OSIIRIS · POS</h1>
            {currentShift ? (
              <p className="text-xs text-black/40 mt-0.5">
                Turno activo · {new Date(currentShift.startTime).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                {' '}· Ventas: {fmtUSD(currentShift.totalSales)}
              </p>
            ) : (
              <p className="text-xs text-[--color-error] mt-0.5 font-medium">Sin turno activo</p>
            )}
          </div>
          <div className="flex gap-2">
            {!currentShift ? (
              <button
                onClick={() => setShowOpenShift(true)}
                className="px-3 py-2 bg-black text-white text-xs uppercase tracking-widest hover:bg-black/80 transition-colors"
              >
                Abrir Caja
              </button>
            ) : (
              <button
                onClick={() => setShowCloseModal(true)}
                className="px-3 py-2 border border-black text-black text-xs uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
              >
                Cerrar Caja
              </button>
            )}
          </div>
        </div>

        {/* Buscador */}
        <div className="px-4 py-3 border-b border-black/5">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, SKU o color..."
              className="w-full border-b border-black/20 focus:border-black py-2 pr-10 bg-transparent text-sm outline-none transition-[border-color] duration-300 placeholder:text-black/30"
              autoFocus
            />
            {isSearching && (
              <div className="absolute right-2 top-2.5 w-4 h-4 border border-black border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        </div>

        {/* Resultados de búsqueda */}
        <div className="flex-1 overflow-y-auto p-4">
          {searchResults.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {searchResults.map(variant => (
                <ProductCard
                  key={variant.variantId}
                  variant={variant}
                  onAdd={() => addLineItem(variant)}
                />
              ))}
            </div>
          ) : searchQuery.length >= 2 && !isSearching ? (
            <div className="text-center py-12 text-black/30 text-[10px] uppercase tracking-widest">
              Sin resultados para &quot;{searchQuery}&quot;
            </div>
          ) : (
            <div className="text-center py-12 text-black/20 text-[10px] uppercase tracking-widest">
              Busca un producto para comenzar
            </div>
          )}
        </div>
      </div>

      {/* ── Panel derecho: Ticket de venta ── */}
      <div className="w-full lg:w-96 flex flex-col border-t border-black/10 lg:border-t-0 lg:border-l-2 lg:border-black">

        {/* Ticket header */}
        <div className="px-4 py-4 border-b border-black/10 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-widest">
            Venta{' '}
            <span className="font-normal text-black/40">
              ({getItemCount()} item{getItemCount() !== 1 ? 's' : ''})
            </span>
          </h2>
          {lineItems.length > 0 && (
            <button
              onClick={clearSale}
              className="text-xs text-black/30 hover:text-black transition-colors"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Líneas de la venta */}
        <div className="flex-1 overflow-y-auto">
          {lineItems.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-black/20 text-[10px] uppercase tracking-widest">
              Sin productos
            </div>
          ) : (
            lineItems.map(line => (
              <div
                key={line.variant.variantId}
                className="flex items-center gap-3 px-4 py-3 border-b border-black/10"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold uppercase truncate">{line.variant.productName}</p>
                  <p className="text-[10px] text-black/40 uppercase tracking-widest">{line.variant.color} / {line.variant.size}</p>
                </div>
                <div className="flex items-center gap-0">
                  <button
                    onClick={() => updateLineQty(line.variant.variantId, line.quantity - 1)}
                    className="w-6 h-6 border border-black text-xs hover:bg-black hover:text-white transition-none"
                  >
                    −
                  </button>
                  <span className="text-xs font-bold w-7 text-center border-y border-black h-6 flex items-center justify-center">{line.quantity}</span>
                  <button
                    onClick={() => updateLineQty(line.variant.variantId, line.quantity + 1)}
                    className="w-6 h-6 border border-black text-xs hover:bg-black hover:text-white transition-none"
                  >
                    +
                  </button>
                </div>
                <span className="text-xs font-mono font-bold w-16 text-right">{fmtUSD(line.lineTotal)}</span>
                <button
                  onClick={() => removeLineItem(line.variant.variantId)}
                  className="text-black/20 hover:text-black transition-none text-xs ml-1"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totales + acción */}
        <div className="border-t-2 border-black px-4 py-4 space-y-3">
          <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-black/50">
            <span>Subtotal USD</span>
            <span className="font-mono font-black text-black">{fmtUSD(getSubtotalUSD())}</span>
          </div>
          <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-black/50">
            <span>Total Bs.</span>
            <span className="font-mono text-black">{getSubtotalVES().toLocaleString('es-VE', { maximumFractionDigits: 2 })} Bs.</span>
          </div>
          
          <div className="pt-2">
            <label className="block text-[10px] uppercase tracking-widest text-black/40 mb-2">Método de Pago</label>
            <div className="grid grid-cols-2 gap-2">
              {enabledMethods.map(method => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 text-[10px] uppercase tracking-widest font-bold border transition-colors ${paymentMethod === method ? 'bg-black text-white border-black' : 'bg-transparent text-black border-black/20 hover:border-black'}`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleFinalizeSale}
            disabled={lineItems.length === 0 || !currentShift || isProcessing}
            className="w-full bg-black text-white mt-2 py-6 text-lg font-black uppercase tracking-widest hover:bg-neutral-900 transition-none disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {isProcessing ? 'Procesando...' : `Cobrar ${fmtUSD(getSubtotalUSD())}`}
          </button>
        </div>
      </div>

      {/* ── Modal: Abrir Caja ── */}
      {showOpenShift && (
        <ShiftModal
          title="Abrir Turno de Caja"
          label="Efectivo inicial (USD)"
          value={openAmount}
          onChange={setOpenAmount}
          onConfirm={handleOpenShift}
          onCancel={() => setShowOpenShift(false)}
          confirmText="Abrir Turno"
          isLoading={isProcessing}
        />
      )}

      {/* ── Modal: Cerrar Caja ── */}
      {showCloseModal && (
        <ShiftModal
          title="Cerrar Turno de Caja"
          label="Efectivo final en caja (USD)"
          value={finalAmount}
          onChange={setFinalAmount}
          onConfirm={handleCloseShift}
          onCancel={() => setShowCloseModal(false)}
          confirmText="Cerrar Turno"
          isLoading={isProcessing}
          subtitle={currentShift ? `Total de ventas: ${fmtUSD(currentShift.totalSales)}` : undefined}
        />
      )}
    </div>
  )
}

// ── Sub-componentes ───────────────────────────────────────────────────────────

function ProductCard({ variant, onAdd }: { variant: POSVariant; onAdd: () => void }) {
  return (
    <button
      onClick={onAdd}
      className="border border-black/10 p-3 text-left hover:border-black transition-none w-full active:bg-gray-100"
    >
      <div className="aspect-square bg-black/3 mb-2 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={variant.mainImage}
          alt={variant.productName}
          className="w-full h-full object-cover"
        />
      </div>
      <p className="text-xs font-medium truncate">{variant.productName}</p>
      <p className="text-[10px] text-black/40 truncate">{variant.color} / {variant.size}</p>
      <div className="flex items-center justify-between mt-1">
        <span className="text-xs font-mono font-bold">${variant.priceUSD.toFixed(2)}</span>
        <span className="text-[10px] text-black/30">Stock: {variant.stock}</span>
      </div>
    </button>
  )
}

function ShiftModal({
  title, label, subtitle, value, onChange, onConfirm, onCancel, confirmText, isLoading,
}: {
  title: string; label: string; subtitle?: string
  value: string; onChange: (v: string) => void
  onConfirm: () => void; onCancel: () => void
  confirmText: string; isLoading: boolean
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onCancel}
    >
      <div
        className="bg-white border-2 border-black w-full max-w-sm mx-4 p-6 space-y-5"
        onClick={e => e.stopPropagation()}
      >
        <div>
          <h3 className="font-bold uppercase tracking-widest text-sm">{title}</h3>
          {subtitle && <p className="text-xs text-black/50 mt-1">{subtitle}</p>}
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-widest text-black/40 mb-1">{label}</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-full border-b border-black/20 focus:border-black py-2 bg-transparent text-sm outline-none transition-[border-color] duration-300"
            autoFocus
          />
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 border border-black/20 py-3 text-xs uppercase tracking-widest hover:border-black transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="flex-1 bg-black text-white py-3 text-xs uppercase tracking-widest hover:bg-black/80 transition-colors disabled:opacity-40"
          >
            {isLoading ? '...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
