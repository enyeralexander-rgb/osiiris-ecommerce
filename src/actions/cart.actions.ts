'use server'

import { query } from '@/lib/db'

// =================== TIPOS ===================

export interface CartVariantSnapshot {
  variantId: string
  /** basePriceUSD + priceModifier ya sumados y convertidos a number */
  priceUSD: number
  /** Stock real en DB al momento de la consulta */
  stock: number
}

export interface ValidateCartResult {
  success: boolean
  data?: CartVariantSnapshot[]
  error?: string
}

// Tipo de fila cruda que retorna PostgreSQL (DECIMAL llega como string)
interface RawVariantRow {
  variantId: string
  basePriceUSD: string
  priceModifier: string
  stock: number
}

// =================== SERVER ACTIONS ===================

/**
 * Valida precios y stock de las variantes del carrito contra la base de datos.
 * REGLA: Los campos DECIMAL (basePriceUSD, priceModifier) llegan como strings
 * desde pg y se convierten a number antes de retornar al cliente.
 *
 * @param variantIds - Array de Variant.id a validar
 * @returns { success, data: CartVariantSnapshot[], error? }
 */
export async function validateCartPricesAndStock(
  variantIds: string[]
): Promise<ValidateCartResult> {
  if (!variantIds.length) {
    return { success: true, data: [] }
  }

  try {
    const rows = await query<RawVariantRow>(
      `SELECT
         v.id          AS "variantId",
         p."basePriceUSD",
         v."priceModifier",
         v.stock
       FROM "Variant" v
       JOIN "Product" p ON p.id = v."productId"
       WHERE v.id = ANY($1::text[])
         AND v."isActive" = true
         AND p."isVisible" = true`,
      [variantIds]
    )

    const data: CartVariantSnapshot[] = rows.map((row) => ({
      variantId: row.variantId,
      // CRÍTICO: pg retorna DECIMAL como string → Number() obligatorio
      priceUSD: Number(row.basePriceUSD) + Number(row.priceModifier),
      stock: Number(row.stock),
    }))

    return { success: true, data }
  } catch (error) {
    console.error('[Cart] ❌ validateCartPricesAndStock error:', error)
    return {
      success: false,
      error: 'No se pudo validar el carrito. Intenta de nuevo.',
    }
  }
}

/**
 * Obtiene la tasa de cambio actual desde SystemSettings.
 * Server-only — se usa para inicializar el store de Zustand en el cliente.
 */
export async function getExchangeRate(): Promise<{ success: boolean; rate: number }> {
  try {
    const rows = await query<{ exchangeRateUSD: string }>(
      `SELECT "exchangeRateUSD" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    )
    const rate = rows[0] ? Number(rows[0].exchangeRateUSD) : 40
    return { success: true, rate }
  } catch (error) {
    console.error('[Cart] ❌ getExchangeRate error:', error)
    return { success: false, rate: 40 }
  }
}
