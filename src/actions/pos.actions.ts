'use server'

import { query, queryOne, execute } from '@/lib/db'
import { checkCashierAccess } from '@/lib/auth-helpers'
import { nanoid } from 'nanoid'
import { createNotification } from './notification.actions'
import { generateOrderNumber } from './order.actions'

// ── Tipos ───────────────────────────────────────────────────────────────────

export interface CashShiftResult {
  success: boolean
  data?: {
    id: string
    userId: string
    startTime: Date
    endTime: Date | null
    initialAmount: number
    finalAmount: number | null
    totalSales: number
    status: 'OPEN' | 'CLOSED'
    notes: string | null
  }
  error?: string
}

// ── Búsqueda de productos para POS ─────────────────────────────────────────

export async function searchPOSProducts(query_str: string) {
  try {
    const access = await checkCashierAccess()
    if (!access.authorized) return { success: false, error: access.error, data: [] }

    const term = `%${query_str.trim().toLowerCase()}%`

    const rows = await query<{
      variantId: string
      productId: string
      productName: string
      sku: string
      color: string
      size: string
      mainImage: string
      priceUSD: string
      stock: number
    }>(
      `SELECT
         v.id         AS "variantId",
         p.id         AS "productId",
         p.name       AS "productName",
         COALESCE(v.sku, p.slug || '-' || v.color || '-' || v.size) AS sku,
         v.color,
         v.size,
         p."mainImage",
         (p."basePriceUSD" + COALESCE(v."priceModifier", 0))::text AS "priceUSD",
         v.stock
       FROM "Variant" v
       JOIN "Product" p ON p.id = v."productId"
       WHERE p."isVisible" = true
         AND v.stock > 0
         AND (
           LOWER(p.name) LIKE $1
           OR LOWER(COALESCE(v.sku, '')) LIKE $1
           OR LOWER(v.color) LIKE $1
         )
       ORDER BY p.name, v.color, v.size
       LIMIT 20`,
      [term]
    )

    return {
      success: true,
      data: rows.map(r => ({
        ...r,
        priceUSD: Number(r.priceUSD),
      })),
    }
  } catch (err) {
    console.error('[POS] searchPOSProducts error:', err)
    return { success: false, error: 'Error al buscar productos', data: [] }
  }
}

// ── Apertura de turno (Shift Open) ─────────────────────────────────────────

export async function openCashShift(initialAmount: number): Promise<CashShiftResult> {
  try {
    const access = await checkCashierAccess()
    if (!access.authorized) return { success: false, error: access.error }

    // Verificar que no haya un turno abierto para este usuario
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM "CashShift" WHERE "userId" = $1 AND status = 'OPEN' LIMIT 1`,
      [access.userId]
    )
    if (existing) {
      return { success: false, error: 'Ya tienes un turno de caja abierto' }
    }

    const id = nanoid()
    const row = await queryOne<{
      id: string; userId: string; startTime: Date; endTime: Date | null
      initialAmount: string; finalAmount: string | null; totalSales: string; status: string; notes: string | null
    }>(
      `INSERT INTO "CashShift" (id, "userId", "initialAmount", status)
       VALUES ($1, $2, $3, 'OPEN')
       RETURNING *`,
      [id, access.userId, initialAmount]
    )

    if (!row) return { success: false, error: 'Error al abrir el turno' }

    return {
      success: true,
      data: {
        ...row,
        initialAmount: Number(row.initialAmount),
        finalAmount: row.finalAmount ? Number(row.finalAmount) : null,
        totalSales: Number(row.totalSales),
        status: row.status as 'OPEN' | 'CLOSED',
      },
    }
  } catch (err) {
    console.error('[POS] openCashShift error:', err)
    return { success: false, error: 'Error al abrir el turno de caja' }
  }
}

// ── Cierre de turno (Shift Close) ──────────────────────────────────────────

export async function closeCashShift(
  shiftId: string,
  finalAmount: number,
  notes?: string
): Promise<CashShiftResult> {
  try {
    const access = await checkCashierAccess()
    if (!access.authorized) return { success: false, error: access.error }

    const row = await queryOne<{
      id: string; userId: string; startTime: Date; endTime: Date | null
      initialAmount: string; finalAmount: string | null; totalSales: string; status: string; notes: string | null
    }>(
      `UPDATE "CashShift"
       SET "endTime" = NOW(), "finalAmount" = $1, status = 'CLOSED', notes = $2, "updatedAt" = NOW()
       WHERE id = $3 AND "userId" = $4 AND status = 'OPEN'
       RETURNING *`,
      [finalAmount, notes ?? null, shiftId, access.userId]
    )

    if (!row) return { success: false, error: 'Turno no encontrado o ya cerrado' }

    return {
      success: true,
      data: {
        ...row,
        initialAmount: Number(row.initialAmount),
        finalAmount: row.finalAmount ? Number(row.finalAmount) : null,
        totalSales: Number(row.totalSales),
        status: row.status as 'OPEN' | 'CLOSED',
      },
    }
  } catch (err) {
    console.error('[POS] closeCashShift error:', err)
    return { success: false, error: 'Error al cerrar el turno de caja' }
  }
}

// ── Obtener el turno activo del cajero ─────────────────────────────────────

export async function getActiveCashShift(): Promise<CashShiftResult> {
  try {
    const access = await checkCashierAccess()
    if (!access.authorized) return { success: false, error: access.error }

    const row = await queryOne<{
      id: string; userId: string; startTime: Date; endTime: Date | null
      initialAmount: string; finalAmount: string | null; totalSales: string; status: string; notes: string | null
    }>(
      `SELECT * FROM "CashShift" WHERE "userId" = $1 AND status = 'OPEN' ORDER BY "startTime" DESC LIMIT 1`,
      [access.userId]
    )

    if (!row) return { success: false, error: 'No hay turno abierto', data: undefined }

    return {
      success: true,
      data: {
        ...row,
        initialAmount: Number(row.initialAmount),
        finalAmount: row.finalAmount ? Number(row.finalAmount) : null,
        totalSales: Number(row.totalSales),
        status: row.status as 'OPEN' | 'CLOSED',
      },
    }
  } catch (err) {
    console.error('[POS] getActiveCashShift error:', err)
    return { success: false, error: 'Error al obtener el turno activo' }
  }
}

// ── Actualizar totalSales y descontar stock (v2.1 — integración financiera) ───

export interface POSSaleItem {
  variantId: string
  quantity: number
  priceUSD: number
  // Optional enrichment — populated when the caller has product context.
  // If absent, a lookup is performed inside addSaleToShift.
  productId?: string
  productName?: string
  variantInfo?: string
}

export async function addSaleToShift(
  shiftId: string,
  saleAmount: number,
  items: POSSaleItem[],
  paymentMethod: string = 'Efectivo'
): Promise<{ success: boolean; error?: string }> {
  try {
    const access = await checkCashierAccess()
    if (!access.authorized) return { success: false, error: access.error }

    // Importar getClient desde db
    const { getClient } = await import('@/lib/db')
    const client = await getClient()

    try {
      await client.query('BEGIN')

      // ── T4: FOR UPDATE SKIP LOCKED — bloquear filas de variantes ──
      const variantIds = items.map(i => i.variantId)
      const lockedResult = await client.query<{ id: string; stock: number }>(
        `SELECT id, stock FROM "Variant"
         WHERE id = ANY($1::text[])
         FOR UPDATE SKIP LOCKED`,
        [variantIds]
      )

      if (lockedResult.rowCount !== variantIds.length) {
        throw new Error('Un artículo está siendo procesado por otra transacción. Intenta en unos segundos.')
      }

      // Validar stock bloqueado
      for (const item of items) {
        const row = lockedResult.rows.find(r => r.id === item.variantId)
        if (!row || row.stock < item.quantity) {
          throw new Error(`Stock insuficiente para uno de los artículos de la venta POS`)
        }
      }

      // Resolver datos de producto para los items que no los traigan
      const variantIdsNeedingLookup = items
        .filter(i => !i.productId || !i.productName)
        .map(i => i.variantId)

      let productLookup: Record<string, { productId: string; productName: string; variantInfo: string }> = {}
      if (variantIdsNeedingLookup.length > 0) {
        const lookupRows = await client.query<{
          variantId: string
          productId: string
          productName: string
          color: string
          size: string
        }>(
          `SELECT v.id AS "variantId", p.id AS "productId", p.name AS "productName", v.color, v.size
           FROM "Variant" v
           JOIN "Product" p ON p.id = v."productId"
           WHERE v.id = ANY($1::text[])`,
          [variantIdsNeedingLookup]
        )
        for (const row of lookupRows.rows) {
          productLookup[row.variantId] = {
            productId: row.productId,
            productName: row.productName,
            variantInfo: `${row.color} / ${row.size}`,
          }
        }
      }

      // ── Unificación del Libro Mayor: Crear Order ──
      const orderNumber = await generateOrderNumber(client)
      
      const settingsRes = await client.query<{ exchangeRateUSD: string }>('SELECT "exchangeRateUSD" FROM "SystemSettings" LIMIT 1')
      const exchangeRate = Number(settingsRes.rows[0]?.exchangeRateUSD || 1)
      const totalVES = saleAmount * exchangeRate

      const orderResult = await client.query<{ id: string }>(
        `INSERT INTO "Order" (id, "orderNumber", "userId", status, "subtotalUSD", "shippingUSD", "totalUSD", "totalVES", "exchangeRateUsed", "shippingAddress", "isGiftPurchase", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, 'pos-customer-id-001', 'DELIVERED', $2, 0, $3, $4, $5, '{}'::jsonb, false, NOW(), NOW())
         RETURNING id`,
        [orderNumber, saleAmount, saleAmount, totalVES, exchangeRate]
      )
      const orderId = orderResult.rows[0].id

      let mappedMethod = 'EFECTIVO'
      const pMethodUpper = paymentMethod.toUpperCase()
      if (pMethodUpper.includes('ZELLE')) mappedMethod = 'ZELLE'
      else if (pMethodUpper.includes('MOVIL')) mappedMethod = 'PAGO_MOVIL'
      else if (pMethodUpper.includes('TRANSFERENCIA')) mappedMethod = 'TRANSFERENCIA'

      await client.query(
        `INSERT INTO "Payment" (id, "orderId", method, status, "amountPaid", "verifiedAt", "verifiedBy", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, 'VERIFIED', $3, NOW(), $4, NOW(), NOW())`,
        [orderId, mappedMethod, saleAmount, access.userId]
      )

      await client.query(
        `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note, "changedBy", "createdAt")
         VALUES (gen_random_uuid()::text, $1, 'DELIVERED', 'Venta física (POS)', $2, NOW())`,
         [orderId, access.userId]
      )

      // Descontar stock artículo por artículo (atómico)
      for (const item of items) {
        const stockRes = await client.query(
          `UPDATE "Variant"
           SET stock = stock - $1, "updatedAt" = NOW()
           WHERE id = $2 AND stock >= $1
           RETURNING id`,
          [item.quantity, item.variantId]
        )
        if (stockRes.rowCount === 0) {
          throw new Error(`Stock agotado para variante ${item.variantId}`)
        }

        // Registrar item de venta POS para reportes
        const lookup = productLookup[item.variantId]
        const productId   = item.productId   ?? lookup?.productId   ?? ''
        const productName = item.productName ?? lookup?.productName ?? 'Producto'
        const variantInfo = item.variantInfo ?? lookup?.variantInfo ?? ''

        if (productId) {
          // Registrar en OrderItem para unificación
          await client.query(
            `INSERT INTO "OrderItem" (id, "orderId", "variantId", quantity, "priceUSD", "productName", "variantInfo")
             VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6)`,
            [orderId, item.variantId, item.quantity, item.priceUSD, productName, variantInfo]
          )

          await client.query(
            `INSERT INTO "POSSaleItem"
               (id, "shiftId", "variantId", "productId", "productName", "variantInfo", quantity, "priceUSD", "paymentMethod")
             VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8)`,
            [shiftId, item.variantId, productId, productName, variantInfo, item.quantity, item.priceUSD, paymentMethod]
          )
        }
      }

      // Actualizar totalSales del turno
      const shiftRes = await client.query(
        `UPDATE "CashShift"
         SET "totalSales" = "totalSales" + $1, "updatedAt" = NOW()
         WHERE id = $2 AND "userId" = $3 AND status = 'OPEN'
         RETURNING id`,
        [saleAmount, shiftId, access.userId]
      )

      if (shiftRes.rowCount === 0) {
        throw new Error('Turno no encontrado o ya cerrado')
      }

      await client.query('COMMIT')

      // Notificar venta POS al ADMIN
      createNotification({
        role: 'ADMIN',
        type: 'NEW_SALE_POS',
        title: 'Venta POS completada',
        message: `Venta de $${saleAmount.toFixed(2)} USD registrada en caja.`,
        data: { shiftId, saleAmount },
        link: '/admin/pos',
      }).catch((e: unknown) => console.error('[Notifications] Error notificando venta POS:', e))

      return { success: true }

    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }

  } catch (err) {
    console.error('[POS] addSaleToShift error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error al registrar venta en el turno',
    }
  }
}
