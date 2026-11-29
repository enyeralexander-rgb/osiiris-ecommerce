// Type for Prisma Decimal
type DecimalValue = { toString: () => string } | number | string

/**
 * Format currency for display
 * This function is safe to use in client components
 */
export function formatCurrency(amount: number | DecimalValue, currency: 'USD' | 'VES' = 'USD'): string {
  const value = typeof amount === 'number' ? amount : Number(amount)
  
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value)
  }
  
  // Formato personalizado para Bolívares: "Bs. 1.234,56"
  const formatted = new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
  
  return `Bs. ${formatted}`
}

/**
 * Calculate total with shipping
 */
export function calculateTotal(
  subtotal: number,
  shippingCost: number = 0
): { subtotal: number; shipping: number; total: number } {
  return {
    subtotal: Number(subtotal.toFixed(2)),
    shipping: Number(shippingCost.toFixed(2)),
    total: Number((subtotal + shippingCost).toFixed(2)),
  }
}
