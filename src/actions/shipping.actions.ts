'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

// ── Lista completa de estados de Venezuela ────────────────────────────────────
const VENEZUELA_STATES = [
  'Amazonas','Anzoátegui','Apure','Aragua','Barinas','Bolívar','Carabobo',
  'Cojedes','Delta Amacuro','Distrito Capital','Falcón','Guárico','Lara',
  'Mérida','Miranda','Monagas','Nueva Esparta','Portuguesa','Sucre',
  'Táchira','Trujillo','Vargas','Yaracuy','Zulia',
]

async function checkAdminAccess() {
  const session = await auth()
  if (!session?.user) return { authorized: false as const, error: 'No autenticado' }
  if (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF') {
    return { authorized: false as const, error: 'No autorizado' }
  }
  return { authorized: true as const, userId: session.user.id }
}

// ── Tipos ─────────────────────────────────────────────────────────────────────

export interface ShippingRate {
  id: string
  stateName: string
  rateUSD: number
  isEnabled: boolean
  estimatedDays: string | null
  updatedAt: Date
}

export interface ShippingRatesData {
  rates: ShippingRate[]
  defaultRateUSD: number
  allStates: string[]
}

// ── Obtener todas las tarifas de envío ────────────────────────────────────────

export async function getShippingRates(): Promise<{ success: boolean; data?: ShippingRatesData; error?: string }> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    // Obtener tarifas existentes en BD
    const rows = await query<{
      id: string
      stateName: string
      rateUSD: string
      isEnabled: boolean
      estimatedDays: string | null
      updatedAt: Date
    }>(`SELECT * FROM "ShippingRate" ORDER BY "stateName" ASC`)

    const existingByState = new Map(rows.map(r => [r.stateName, r]))

    // Para los estados sin tarifa, usar tarifa por defecto de SystemSettings
    const settings = await queryOne<{ defaultShippingUSD: string | null }>(
      `SELECT "defaultShippingUSD" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`
    )
    const defaultRateUSD = Number(settings?.defaultShippingUSD ?? 5)

    // Construir lista completa de todos los estados
    const allRates: ShippingRate[] = VENEZUELA_STATES.map(state => {
      const existing = existingByState.get(state)
      if (existing) {
        return {
          id: existing.id,
          stateName: existing.stateName,
          rateUSD: Number(existing.rateUSD),
          isEnabled: existing.isEnabled,
          estimatedDays: existing.estimatedDays,
          updatedAt: existing.updatedAt,
        }
      }
      return {
        id: '',
        stateName: state,
        rateUSD: defaultRateUSD,
        isEnabled: true,
        estimatedDays: null,
        updatedAt: new Date(),
      }
    })

    return {
      success: true,
      data: {
        rates: allRates,
        defaultRateUSD,
        allStates: VENEZUELA_STATES,
      },
    }
  } catch (error) {
    console.error('[Shipping] getShippingRates error:', error)
    return { success: false, error: 'Error al obtener tarifas de envío' }
  }
}

// ── Actualizar tarifas de envío (upsert masivo) ───────────────────────────────

export interface ShippingRateInput {
  stateName: string
  rateUSD: number
  isEnabled: boolean
  estimatedDays?: string | null
}

export async function updateShippingRates(
  rates: ShippingRateInput[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    const now = new Date()

    for (const rate of rates) {
      if (!VENEZUELA_STATES.includes(rate.stateName)) continue

      const existing = await queryOne<{ id: string }>(
        `SELECT id FROM "ShippingRate" WHERE "stateName" = $1`,
        [rate.stateName]
      )

      if (existing) {
        await execute(
          `UPDATE "ShippingRate"
           SET "rateUSD" = $1, "isEnabled" = $2, "estimatedDays" = $3, "updatedAt" = $4
           WHERE id = $5`,
          [rate.rateUSD, rate.isEnabled, rate.estimatedDays ?? null, now, existing.id]
        )
      } else {
        await execute(
          `INSERT INTO "ShippingRate" (id, "stateName", "rateUSD", "isEnabled", "estimatedDays", "updatedAt")
           VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5)`,
          [rate.stateName, rate.rateUSD, rate.isEnabled, rate.estimatedDays ?? null, now]
        )
      }
    }

    // Sincronizar enabledShippingStates en SystemSettings (para compatibilidad con checkout existente)
    const enabledStates = rates
      .filter(r => r.isEnabled && VENEZUELA_STATES.includes(r.stateName))
      .map(r => r.stateName)

    await execute(
      `UPDATE "SystemSettings" SET "enabledShippingStates" = $1::jsonb, "updatedAt" = $2 WHERE id = 'settings'`,
      [JSON.stringify(enabledStates), now]
    )

    revalidatePath('/admin/shipping-states')
    revalidatePath('/checkout')
    revalidatePath('/direcciones')

    return { success: true }
  } catch (error) {
    console.error('[Shipping] updateShippingRates error:', error)
    return { success: false, error: 'Error al actualizar tarifas de envío' }
  }
}

// ── Aplicar tarifa base a todos los estados ───────────────────────────────────

export async function applyBaseRateToAll(
  rateUSD: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    const now = new Date()

    // Actualizar SystemSettings
    await execute(
      `UPDATE "SystemSettings" SET "defaultShippingUSD" = $1, "updatedAt" = $2 WHERE id = 'settings'`,
      [rateUSD, now]
    )

    // Actualizar todas las filas existentes en ShippingRate
    await execute(
      `UPDATE "ShippingRate" SET "rateUSD" = $1, "updatedAt" = $2`,
      [rateUSD, now]
    )

    revalidatePath('/admin/shipping-states')
    revalidatePath('/checkout')

    return { success: true }
  } catch (error) {
    console.error('[Shipping] applyBaseRateToAll error:', error)
    return { success: false, error: 'Error al aplicar tarifa base' }
  }
}

// ── Obtener tarifa para un estado específico (para checkout) ──────────────────
// Esta función NO requiere auth — la usa el checkout público

export async function getShippingRateForState(stateName: string): Promise<number> {
  try {
    const row = await queryOne<{ rateUSD: string; isEnabled: boolean }>(
      `SELECT "rateUSD", "isEnabled" FROM "ShippingRate" WHERE "stateName" = $1`,
      [stateName]
    )

    if (row && row.isEnabled) {
      return Number(row.rateUSD)
    }

    // Fallback a tarifa por defecto en SystemSettings
    const settings = await queryOne<{ defaultShippingUSD: string | null }>(
      `SELECT "defaultShippingUSD" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`
    )
    return Number(settings?.defaultShippingUSD ?? 5)
  } catch {
    return 5 // Fallback absoluto
  }
}

// ── Obtener estados habilitados (lista simple para filtros) ──────────────────

export async function getEnabledStates(): Promise<string[]> {
  try {
    const rows = await query<{ stateName: string }>(
      `SELECT "stateName" FROM "ShippingRate" WHERE "isEnabled" = true ORDER BY "stateName" ASC`
    )

    if (rows.length > 0) return rows.map(r => r.stateName)

    // Fallback a SystemSettings si no hay filas en ShippingRate
    const settings = await queryOne<{ enabledShippingStates: unknown }>(
      `SELECT "enabledShippingStates" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`
    )
    return Array.isArray(settings?.enabledShippingStates)
      ? (settings.enabledShippingStates as string[])
      : VENEZUELA_STATES
  } catch {
    return VENEZUELA_STATES
  }
}
