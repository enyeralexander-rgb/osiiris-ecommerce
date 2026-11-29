import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useShallow } from 'zustand/shallow'

export interface CartItem {
  variantId: string
  productId: string
  productName: string
  productSlug: string
  categorySlug: string
  mainImage: string
  variantInfo: string // "Rojo / M"
  color: string
  size: string
  priceUSD: number
  quantity: number
  maxStock: number
}

interface CartState {
  items: CartItem[]
  isOpen: boolean
  /** Tasa de cambio USD → VES. Inicializada desde SystemSettings en el servidor. */
  exchangeRate: number

  // Actions
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void
  removeItem: (variantId: string) => void
  updateQuantity: (variantId: string, quantity: number) => void
  /**
   * Parcha silenciosamente priceUSD y maxStock de un ítem cuando el servidor
   * retorna un valor diferente al que hay en localStorage.
   */
  updatePriceAndStock: (variantId: string, priceUSD: number, stock: number) => void
  setExchangeRate: (rate: number) => void
  clearCart: () => void
  toggleCart: () => void
  openCart: () => void
  closeCart: () => void

  // Computed
  getItemCount: () => number
  getSubtotal: () => number
  /** Subtotal en bolívares usando la tasa guardada en el store */
  getSubtotalVES: () => number
  getItem: (variantId: string) => CartItem | undefined
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      exchangeRate: 0, // 0 = no inicializado; ExchangeRateInitializer lo popula

      addItem: (item) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) => i.variantId === item.variantId
          )

          if (existingIndex !== -1) {
            // Update quantity if item exists
            const newItems = [...state.items]
            const existingItem = newItems[existingIndex]
            const newQuantity = Math.min(
              existingItem.quantity + (item.quantity || 1),
              item.maxStock
            )
            newItems[existingIndex] = { ...existingItem, quantity: newQuantity }
            return { items: newItems, isOpen: true }
          }

          // Add new item
          return {
            items: [
              ...state.items,
              { ...item, quantity: item.quantity || 1 },
            ],
            isOpen: true,
          }
        })
      },

      removeItem: (variantId) => {
        set((state) => ({
          items: state.items.filter((item) => item.variantId !== variantId),
        }))
      },

      updateQuantity: (variantId, quantity) => {
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((item) => item.variantId !== variantId),
            }
          }

          return {
            items: state.items.map((item) =>
              item.variantId === variantId
                ? { ...item, quantity: Math.min(quantity, item.maxStock) }
                : item
            ),
          }
        })
      },

      updatePriceAndStock: (variantId, priceUSD, stock) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.variantId === variantId
              ? {
                  ...item,
                  priceUSD,
                  maxStock: stock,
                  // Si la cantidad actual supera el nuevo stock, la ajustamos
                  quantity: Math.min(item.quantity, stock),
                }
              : item
          ),
        }))
      },

      setExchangeRate: (rate) => {
        set({ exchangeRate: rate })
      },

      clearCart: () => {
        set({ items: [], isOpen: false })
      },

      toggleCart: () => {
        set((state) => ({ isOpen: !state.isOpen }))
      },

      openCart: () => {
        set({ isOpen: true })
      },

      closeCart: () => {
        set({ isOpen: false })
      },

      getItemCount: () => {
        return get().items.reduce((acc, item) => acc + item.quantity, 0)
      },

      getSubtotal: () => {
        return get().items.reduce(
          (acc, item) => acc + item.priceUSD * item.quantity,
          0
        )
      },

      getSubtotalVES: () => {
        const { items, exchangeRate } = get()
        return items.reduce(
          (acc, item) => acc + item.priceUSD * item.quantity * exchangeRate,
          0
        )
      },

      getItem: (variantId) => {
        return get().items.find((item) => item.variantId === variantId)
      },
    }),
    {
      name: 'osiiris-cart',
      storage: createJSONStorage(() => localStorage),
      // exchangeRate NO se persiste: siempre se obtiene fresco del servidor
      partialize: (state) => ({ items: state.items }),
    }
  )
)

// Selector hooks for better performance
export const useCartItems = () => useCartStore((state) => state.items)
export const useCartIsOpen = () => useCartStore((state) => state.isOpen)
export const useCartExchangeRate = () => useCartStore((state) => state.exchangeRate)

// Use useShallow to prevent infinite loop with object selectors
export const useCartActions = () => useCartStore(
  useShallow((state) => ({
    addItem: state.addItem,
    removeItem: state.removeItem,
    updateQuantity: state.updateQuantity,
    updatePriceAndStock: state.updatePriceAndStock,
    setExchangeRate: state.setExchangeRate,
    clearCart: state.clearCart,
    toggleCart: state.toggleCart,
    openCart: state.openCart,
    closeCart: state.closeCart,
  }))
)
