import { create } from 'zustand'

// ── Tipos internos del POS ──────────────────────────────────────────────────

export interface POSVariant {
  variantId: string
  productId: string
  productName: string
  sku: string
  color: string
  size: string
  mainImage: string
  priceUSD: number
  stock: number
}

export interface POSLineItem {
  variant: POSVariant
  quantity: number
  lineTotal: number // priceUSD * quantity
}

export interface CashShiftInfo {
  id: string
  startTime: string
  initialAmount: number
  totalSales: number
  status: 'OPEN' | 'CLOSED'
}

// ── Estado del store POS ────────────────────────────────────────────────────

interface POSState {
  // Turno en curso
  currentShift: CashShiftInfo | null

  // Productos en la venta actual
  lineItems: POSLineItem[]

  // Tasa de cambio (desde SystemSettings)
  exchangeRate: number

  // Estado de red
  isOffline: boolean

  // Estado de búsqueda/UI
  searchQuery: string
  searchResults: POSVariant[]

  // Actions — Turno
  openShift: (shift: CashShiftInfo) => void
  closeShift: () => void

  // Actions — Venta
  addLineItem: (variant: POSVariant) => void
  removeLineItem: (variantId: string) => void
  updateLineQty: (variantId: string, qty: number) => void
  clearSale: () => void

  // Actions — Búsqueda
  setSearchQuery: (q: string) => void
  setSearchResults: (results: POSVariant[]) => void

  // Actions — Tasa
  setExchangeRate: (rate: number) => void

  // Actions — Red
  setIsOffline: (status: boolean) => void

  // Computed
  getSubtotalUSD: () => number
  getSubtotalVES: () => number
  getItemCount: () => number
}

// ── Implementación ──────────────────────────────────────────────────────────

export const usePOSStore = create<POSState>((set, get) => ({
  currentShift: null,
  lineItems: [],
  exchangeRate: 0,
  isOffline: false,
  searchQuery: '',
  searchResults: [],

  // ── Turno ──
  openShift: (shift) => set({ currentShift: shift }),
  closeShift: () => set({ currentShift: null, lineItems: [] }),

  // ── Líneas de venta ──
  addLineItem: (variant) => {
    const { lineItems } = get()
    const existing = lineItems.find(l => l.variant.variantId === variant.variantId)
    if (existing) {
      // Incrementar cantidad si hay stock disponible
      if (existing.quantity < variant.stock) {
        set({
          lineItems: lineItems.map(l =>
            l.variant.variantId === variant.variantId
              ? { ...l, quantity: l.quantity + 1, lineTotal: (l.quantity + 1) * l.variant.priceUSD }
              : l
          ),
        })
      }
    } else {
      // Nueva línea
      set({
        lineItems: [
          ...lineItems,
          { variant, quantity: 1, lineTotal: variant.priceUSD },
        ],
      })
    }
  },

  removeLineItem: (variantId) =>
    set(s => ({ lineItems: s.lineItems.filter(l => l.variant.variantId !== variantId) })),

  updateLineQty: (variantId, qty) =>
    set(s => ({
      lineItems: qty <= 0
        ? s.lineItems.filter(l => l.variant.variantId !== variantId)
        : s.lineItems.map(l =>
            l.variant.variantId === variantId
              ? { ...l, quantity: qty, lineTotal: qty * l.variant.priceUSD }
              : l
          ),
    })),

  clearSale: () => set({ lineItems: [], searchQuery: '', searchResults: [] }),

  // ── Búsqueda ──
  setSearchQuery: (q) => set({ searchQuery: q }),
  setSearchResults: (results) => set({ searchResults: results }),

  // ── Tasa ──
  setExchangeRate: (rate) => set({ exchangeRate: rate }),

  // ── Red ──
  setIsOffline: (status) => set({ isOffline: status }),

  // ── Computed ──
  getSubtotalUSD: () =>
    get().lineItems.reduce((acc, l) => acc + l.lineTotal, 0),

  getSubtotalVES: () => {
    const { exchangeRate } = get()
    return get().getSubtotalUSD() * (exchangeRate || 1)
  },

  getItemCount: () =>
    get().lineItems.reduce((acc, l) => acc + l.quantity, 0),
}))
