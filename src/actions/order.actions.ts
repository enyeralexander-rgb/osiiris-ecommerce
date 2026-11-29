'use server'

import { query, queryOne, execute, getClient } from '@/lib/db'
import { auth } from '@/lib/auth'
import { getExchangeRate, convertUSDtoVES } from '@/lib/currency.server'
import {
  createOrderSchema,
  updateOrderStatusSchema,
  submitPaymentSchema,
  verifyPaymentSchema,
  type CreateOrderInput,
  type UpdateOrderStatusInput,
  type SubmitPaymentInput,
  type VerifyPaymentInput,
} from '@/lib/zod-schemas'
import { revalidatePath } from 'next/cache'
import { sendOrderStatusEmail, sendEmail, emailTemplates, sendReviewRequestEmail } from '@/lib/email'
import { getSystemSettings } from './admin.actions'
import { ensureInventoryIntegrity, triggerCleanupIfNeeded } from '@/lib/inventory'
import { deleteFiles } from '@/lib/blob'
import { rateLimitAction } from '@/lib/rate-limit'
import { createNotification } from './notification.actions'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

// ==================== GENERATE ORDER NUMBER ====================

export async function generateOrderNumber(client?: import('pg').PoolClient): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `OSI-${year}-`

  const sql = 'SELECT "orderNumber" FROM "Order" WHERE "orderNumber" LIKE $1 ORDER BY "createdAt" DESC LIMIT 1'
  const params = [`${prefix}%`]
  let lastOrder: { orderNumber: string } | null
  if (client) {
    const r = await client.query(sql, params)
    lastOrder = (r.rows[0] as { orderNumber: string }) ?? null
  } else {
    lastOrder = await queryOne<{ orderNumber: string }>(sql, params)
  }

  let nextNumber = 1
  if (lastOrder?.orderNumber) {
    const lastNum = parseInt(lastOrder.orderNumber.replace(prefix, ''), 10)
    nextNumber = lastNum + 1
  }

  return `${prefix}${nextNumber.toString().padStart(5, '0')}`
}

// ==================== CREATE ORDER ====================

export async function createOrder(input: CreateOrderInput): Promise<ActionResult<{ orderId: string; orderNumber: string }>> {
  try {
    // ── P1 Security Seal: Rate limit — 5 intentos por IP por minuto ──
    const rl = await rateLimitAction('createOrder', { limit: 5, interval: '60s' })
    if (!rl.success) {
      return {
        success: false,
        error: 'Has intentado crear demasiadas órdenes muy rápido. Por favor, espera un minuto.',
      }
    }

    // Auto-cleanup si han pasado >30 min desde el último run (throttled, fire-and-forget)
    triggerCleanupIfNeeded()

    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'Debes iniciar sesión para realizar un pedido' }
    }

    if (session.user.isBlacklisted) {
      return { success: false, error: 'Tu cuenta ha sido suspendida' }
    }

    const validation = createOrderSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data
    const userId = session.user.id

    const exchangeRate = await getExchangeRate()

    // ── Pre-txn: solo necesitamos precios y visibilidad (sin stock) ──
    const variantIds = data.items.map((item) => item.variantId)
    const variantPrices = await query<{
      id: string
      productId: string
      priceModifier: string
      color: string
      size: string
      product_id: string
      product_name: string
      product_basePriceUSD: string
      product_isVisible: boolean
    }>(
      `SELECT v.id, v."productId", v."priceModifier", v.color, v.size,
              p.id as "product_id", p.name as "product_name", p."basePriceUSD" as "product_basePriceUSD", p."isVisible" as "product_isVisible"
       FROM "Variant" v
       JOIN "Product" p ON p.id = v."productId"
       WHERE v.id = ANY($1::text[])`,
      [variantIds]
    )

    // Validar visibilidad antes de entrar a la transacción
    for (const item of data.items) {
      const v = variantPrices.find((vp) => vp.id === item.variantId)
      if (!v) return { success: false, error: 'Producto no encontrado' }
      if (!v.product_isVisible) return { success: false, error: `${v.product_name} no está disponible` }
    }

    let subtotalUSD = 0
    const orderItems: Array<{
      variantId: string
      quantity: number
      priceUSD: number
      productName: string
      variantInfo: string
    }> = []

    for (const item of data.items) {
      const v = variantPrices.find((vp) => vp.id === item.variantId)!
      const unitPrice = Number(v.product_basePriceUSD) + Number(v.priceModifier)
      subtotalUSD += unitPrice * item.quantity
      orderItems.push({
        variantId: v.id,
        quantity: item.quantity,
        priceUSD: unitPrice,
        productName: v.product_name,
        variantInfo: `${v.color} / ${v.size}`,
      })
    }

    const settings = await queryOne<{ enabledShippingStates: unknown; freeShippingMinUSD: string | null; shippingEnabled: boolean }>(
      'SELECT "enabledShippingStates", "freeShippingMinUSD", "shippingEnabled" FROM "SystemSettings" WHERE id = \'settings\''
    )

    if (settings && !settings.shippingEnabled) {
      return { success: false, error: 'Los envíos están temporalmente deshabilitados' }
    }

    let shippingUSD = 5 // default fallback
    
    // Calcular costo según el estado de envío
    if (data.shippingAddress?.state && settings?.enabledShippingStates) {
      const rawStates = settings.enabledShippingStates
      if (Array.isArray(rawStates)) {
        if (rawStates.length > 0 && typeof rawStates[0] === 'string') {
          // Fallback legacy (si por alguna razón no se migró)
          shippingUSD = 5
        } else {
          // Estructura nueva: { state: string; priceUSD: number }
          const config = (rawStates as { state: string; priceUSD: number }[]).find(
            s => s.state === data.shippingAddress.state
          )
          if (config) {
            shippingUSD = Number(config.priceUSD)
          }
        }
      }
    }

    if (settings?.freeShippingMinUSD && subtotalUSD >= Number(settings.freeShippingMinUSD)) {
      shippingUSD = 0
    }

    const totalUSD = subtotalUSD + shippingUSD
    const totalVES = await convertUSDtoVES(totalUSD)

    let shippingAddress = data.shippingAddress
    let giftWishlistId: string | null = null

    if (data.isGiftPurchase && data.giftWishlistId) {
      const wishlist = await queryOne<{ id: string; userId: string }>(
        'SELECT id, "userId" FROM "Wishlist" WHERE id = $1',
        [data.giftWishlistId]
      )

      if (!wishlist) {
        return { success: false, error: 'Lista de deseos no encontrada' }
      }

      const recipientAddress = await queryOne<{
        fullName: string
        phone: string
        state: string
        city: string
        municipality: string | null
        address: string
        reference: string | null
        zipCode: string | null
      }>(
        'SELECT "fullName", phone, state, city, municipality, address, reference, "zipCode" FROM "Address" WHERE "userId" = $1 AND "isDefault" = true LIMIT 1',
        [wishlist.userId]
      )

      if (!recipientAddress) {
        return { success: false, error: 'El destinatario no tiene dirección configurada' }
      }

      shippingAddress = {
        fullName: recipientAddress.fullName,
        phone: recipientAddress.phone,
        state: recipientAddress.state,
        city: recipientAddress.city,
        municipality: recipientAddress.municipality || undefined,
        address: recipientAddress.address,
        reference: recipientAddress.reference || undefined,
        zipCode: recipientAddress.zipCode || undefined,
      }

      giftWishlistId = data.giftWishlistId
    }

    let campaignLinkId: string | null = null
    if (data.campaignSlug) {
      const camp = await queryOne<{ id: string }>(
        'SELECT id FROM "CampaignLink" WHERE slug = $1',
        [data.campaignSlug]
      )
      campaignLinkId = camp?.id ?? null
    }

    const client = await getClient()
    try {
      await client.query('BEGIN')

      // ── T3: P3 Audit Fix — FOR UPDATE SKIP LOCKED ────────────────────────
      // Bloquea las filas de variantes DENTRO de la transacción.
      // SKIP LOCKED: si otra transacción concurrente ya las bloqueó,
      // fallamos inmediatamente (sin deadlock) con error de stock.
      const lockedVariants = await client.query<{ id: string; stock: number }>(
        `SELECT id, stock FROM "Variant"
         WHERE id = ANY($1::text[])
         FOR UPDATE SKIP LOCKED`,
        [variantIds]
      )

      // Verificar que se bloquearon todas las variantes (si alguna está LOCKED es porque
      // otra transacción la tiene → fallo de stock)
      if (lockedVariants.rowCount !== variantIds.length) {
        throw new Error('Uno de los artículos está siendo procesado por otro pedido. Intenta en unos segundos.')
      }

      // Validar stock con los datos bloqueados (frescos, sin TOCTOU)
      for (const item of orderItems) {
        const lockedRow = lockedVariants.rows.find(r => r.id === item.variantId)
        if (!lockedRow || lockedRow.stock < item.quantity) {
          throw new Error(`Stock insuficiente para uno de los artículos seleccionados`)
        }
      }
      // ── Fin T3: las filas están bloqueadas hasta COMMIT/ROLLBACK ─────────

      const orderNumber = await generateOrderNumber(client)

      const orderResult = await client.query(
        `INSERT INTO "Order" (id, "orderNumber", "userId", status, "subtotalUSD", "shippingUSD", "totalUSD", "totalVES", "exchangeRateUsed", "shippingAddress", "isGiftPurchase", "giftWishlistId", "giftMessage", "campaignLinkId", "customerNotes", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, 'PENDING_PAYMENT', $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, NOW(), NOW())
         RETURNING id, "orderNumber"`,
        [
          orderNumber,
          userId,
          subtotalUSD,
          shippingUSD,
          totalUSD,
          totalVES,
          exchangeRate,
          JSON.stringify(shippingAddress),
          data.isGiftPurchase ?? false,
          giftWishlistId,
          data.giftMessage ?? null,
          campaignLinkId,
          data.customerNotes ?? null,
        ]
      )
      const newOrder = orderResult.rows[0]

      for (const item of orderItems) {
        await client.query(
          `INSERT INTO "OrderItem" (id, "orderId", "variantId", quantity, "priceUSD", "productName", "variantInfo")
           VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6)`,
          [newOrder.id, item.variantId, item.quantity, item.priceUSD, item.productName, item.variantInfo]
        )

        // Decuento atómico — las filas ya están bloqueadas con FOR UPDATE, no hay race
        const stockResult = await client.query(
          `UPDATE "Variant" SET stock = stock - $1, "updatedAt" = NOW() WHERE id = $2 AND stock >= $1 RETURNING id`,
          [item.quantity, item.variantId]
        )

        if (stockResult.rowCount === 0) {
          throw new Error(`Stock agotado al momento de procesar el pedido`)
        }
      }

      // Stock reservado atómicamente por 30 min hasta confirmación de pago

      await client.query(
        `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note)
         VALUES (gen_random_uuid()::text, $1, 'PENDING_PAYMENT', 'Orden creada, esperando pago')`,
        [newOrder.id]
      )

      if (data.isGiftPurchase && giftWishlistId) {
        for (const item of data.items) {
          const v = variantPrices.find((vp) => vp.id === item.variantId)
          if (v) {
            await client.query(
              `UPDATE "WishlistItem" SET "isPurchased" = true, "purchasedById" = $1, "purchasedAt" = NOW()
               WHERE "wishlistId" = $2 AND "productId" = $3 AND "isPurchased" = false`,
              [userId, giftWishlistId, v.productId]
            )
          }
        }
      }

      if (data.campaignSlug) {
        await client.query(
          'UPDATE "CampaignLink" SET purchases = purchases + 1, "revenueUSD" = "revenueUSD" + $1, "updatedAt" = NOW() WHERE slug = $2',
          [totalUSD, data.campaignSlug]
        )
      }

      await client.query('COMMIT')

      // Notificar a ADMIN/STAFF del nuevo pedido
      createNotification({
        role: 'ADMIN',
        type: 'NEW_ORDER',
        title: `Nuevo pedido #${newOrder.orderNumber}`,
        message: `${session.user.name || session.user.email} realizó un pedido por $${totalUSD.toFixed(2)} USD`,
        data: { orderId: newOrder.id, orderNumber: newOrder.orderNumber, totalUSD },
        link: `/admin/orders/${newOrder.id}`,
      }).catch((e: unknown) => console.error('[Notifications] Error notificando nuevo pedido:', e))

      try {
        if (session.user.email) {
          const emailTemplate = emailTemplates.orderConfirmation({
            customerName: session.user.name || 'Cliente',
            orderNumber: newOrder.orderNumber,
            totalUSD: `$${totalUSD.toFixed(2)} USD`,
            totalVES: `${totalVES.toFixed(2)} Bs`,
            items: orderItems.map(i => ({
              name: i.productName + (i.variantInfo ? ` (${i.variantInfo})` : ''),
              quantity: i.quantity,
              price: `$${(i.priceUSD * i.quantity).toFixed(2)} USD`
            }))
          })
          
          sendEmail({
            to: session.user.email,
            ...emailTemplate
          }).catch(e => console.error('Error background email:', e))
        }
      } catch (e) {
        console.error('Error preparando email de confirmación:', e)
      }

      revalidatePath('/pedidos')

      return {
        success: true,
        data: {
          orderId: newOrder.id,
          orderNumber: newOrder.orderNumber,
        },
      }
    } catch (txError) {
      await client.query('ROLLBACK')
      throw txError
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Error creating order:', error)
    return { success: false, error: 'Error al crear el pedido' }
  }
}

// ==================== SUBMIT PAYMENT ====================

export async function submitPayment(input: SubmitPaymentInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'No autenticado' }
    }

    const validation = submitPaymentSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const data = validation.data

    const order = await queryOne<{ id: string; userId: string; status: string } & { payment_id?: string }>(
      `SELECT o.id, o."userId", o.status, p.id as payment_id
       FROM "Order" o
       LEFT JOIN "Payment" p ON p."orderId" = o.id
       WHERE o.id = $1`,
      [data.orderId]
    )

    if (!order) {
      return { success: false, error: 'Orden no encontrada' }
    }

    if (order.userId !== session.user.id) {
      return { success: false, error: 'No autorizado' }
    }

    if (order.status !== 'PENDING_PAYMENT') {
      return { success: false, error: 'Esta orden ya tiene un pago registrado' }
    }

    const now = new Date()

    if (order.payment_id) {
      await execute(
        `UPDATE "Payment" SET method = $1, cedula = $2, "bankOrigin" = $3, "phoneNumber" = $4, "referenceNumber" = $5,
         "proofImageUrl" = $6, "amountPaid" = $7, status = 'PENDING', "updatedAt" = $8 WHERE id = $9`,
        [
          data.method,
          data.cedula ?? null,
          data.bankOrigin ?? null,
          data.phoneNumber ?? null,
          data.referenceNumber ?? null,
          data.proofImageUrl ?? null,
          data.amountPaid ?? null,
          now,
          order.payment_id,
        ]
      )
    } else {
      await execute(
        `INSERT INTO "Payment" (id, "orderId", method, cedula, "bankOrigin", "phoneNumber", "referenceNumber", "proofImageUrl", "amountPaid", status, "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', $9, $9)`,
        [
          data.orderId,
          data.method,
          data.cedula ?? null,
          data.bankOrigin ?? null,
          data.phoneNumber ?? null,
          data.referenceNumber ?? null,
          data.proofImageUrl ?? null,
          data.amountPaid ?? null,
          now,
        ]
      )
    }

    await execute('UPDATE "Order" SET status = \'VERIFYING\', "updatedAt" = NOW() WHERE id = $1', [data.orderId])

    await execute(
      `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note)
       VALUES (gen_random_uuid()::text, $1, 'VERIFYING', $2)`,
      [data.orderId, `Comprobante de pago enviado - ${data.method}`]
    )

    revalidatePath('/pedidos')
    revalidatePath('/admin/orders')

    return { success: true }
  } catch (error) {
    console.error('Error submitting payment:', error)
    return { success: false, error: 'Error al enviar el pago' }
  }
}

// ==================== VERIFY PAYMENT (ADMIN) ====================

export async function verifyPayment(input: VerifyPaymentInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const validation = verifyPaymentSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { paymentId, action, rejectionReason } = validation.data

    const payment = await queryOne<{ id: string; orderId: string; proofImageUrl: string | null; orderNumber: string; user_email: string; user_name: string | null; userId: string }>(
      `SELECT p.id, p."orderId", p."proofImageUrl", o."orderNumber", o."userId", u.email as user_email, u.name as user_name
       FROM "Payment" p
       JOIN "Order" o ON o.id = p."orderId"
       JOIN "User" u ON u.id = o."userId"
       WHERE p.id = $1`,
      [paymentId]
    )

    if (!payment) {
      return { success: false, error: 'Pago no encontrado' }
    }

    // Ya no traemos items para reabastecer stock porque la orden debe volver a PENDING_PAYMENT
    // y el stock se liberará con el timeout automático de 30 mins si no hay pago.

    const client = await getClient()
    try {
      await client.query('BEGIN')

      if (action === 'approve') {
        await client.query(
          `UPDATE "Payment" SET status = 'VERIFIED', "verifiedAt" = NOW(), "verifiedBy" = $1, "updatedAt" = NOW() WHERE id = $2`,
          [session.user.id, paymentId]
        )
        await client.query('UPDATE "Order" SET status = \'APPROVED\', "updatedAt" = NOW() WHERE id = $1', [payment.orderId])
        await client.query(
          `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note, "changedBy")
           VALUES (gen_random_uuid()::text, $1, 'APPROVED', 'Pago aprobado', $2)`,
          [payment.orderId, session.user.id]
        )
        await client.query(
          `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
           VALUES (gen_random_uuid()::text, $1, 'APPROVE_PAYMENT', 'payments', $2, $3::jsonb)`,
          [session.user.id, paymentId, JSON.stringify({ orderId: payment.orderId })]
        )
      } else {
        await client.query(
          `UPDATE "Payment" SET status = 'REJECTED', "rejectionReason" = $1, "proofImageUrl" = NULL, "updatedAt" = NOW() WHERE id = $2`,
          [rejectionReason ?? null, paymentId]
        )
        // No restock variants, keep locked for 30 min lazy cleanup limit.
        await client.query('UPDATE "Order" SET status = \'PENDING_PAYMENT\', "updatedAt" = NOW() WHERE id = $1', [payment.orderId])
        await client.query(
          `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note, "changedBy")
           VALUES (gen_random_uuid()::text, $1, 'PENDING_PAYMENT', $2, $3)`,
          [payment.orderId, `Pago rechazado: ${rejectionReason || 'Sin razón especificada'} (Esperando nuevo comprobante)`, session.user.id]
        )
        await client.query(
          `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
           VALUES (gen_random_uuid()::text, $1, 'REJECT_PAYMENT', 'payments', $2, $3::jsonb)`,
          [session.user.id, paymentId, JSON.stringify({ orderId: payment.orderId, reason: rejectionReason })]
        )

        // Delete blob asynchronously
        if (payment.proofImageUrl) {
          deleteFiles([payment.proofImageUrl]).catch(e => console.error('Failed to delete rejected receipt blob:', e))
        }

        // Notify user asynchronously
        sendOrderStatusEmail(payment.user_email, 'PENDING_PAYMENT', {
          customerName: payment.user_name || 'Cliente',
          orderNumber: payment.orderNumber,
          trackingInfo: `Comprobante rechazado: ${rejectionReason || 'No especificida'}. Por favor sube uno nuevo.`,
        }).catch((err: unknown) => console.error('Error enviando email de pago rechazado:', err))
      }

      await client.query('COMMIT')
    } catch (txError) {
      await client.query('ROLLBACK')
      throw txError
    } finally {
      client.release()
    }

    // Notificaciones post-verificación
    if (action === 'approve') {
      createNotification({
        role: 'ADMIN',
        type: 'PAYMENT_VERIFIED',
        title: `Pago verificado — Pedido #${payment.orderNumber}`,
        message: `El pago de ${payment.user_name || payment.user_email} ha sido aprobado.`,
        data: { orderId: payment.orderId, orderNumber: payment.orderNumber },
        link: `/admin/orders/${payment.orderId}`,
      }).catch((e: unknown) => console.error('[Notifications] Error notificando pago verificado:', e))

      createNotification({
        userId: payment.userId,
        type: 'PAYMENT_VERIFIED',
        title: `Pago confirmado — Pedido #${payment.orderNumber}`,
        message: 'Tu pago ha sido verificado y tu pedido está siendo procesado.',
        data: { orderId: payment.orderId, orderNumber: payment.orderNumber },
        link: `/pedidos/${payment.orderId}`,
      }).catch((e: unknown) => console.error('[Notifications] Error notificando pago al usuario:', e))
    } else {
      createNotification({
        userId: payment.userId,
        type: 'PAYMENT_REJECTED',
        title: `Comprobante rechazado — Pedido #${payment.orderNumber}`,
        message: `Tu comprobante de pago fue rechazado. Por favor sube uno nuevo.`,
        data: { orderId: payment.orderId, orderNumber: payment.orderNumber },
        link: `/pedidos/${payment.orderId}`,
      }).catch((e: unknown) => console.error('[Notifications] Error notificando rechazo al usuario:', e))
    }

    revalidatePath('/admin/orders')
    revalidatePath('/pedidos')

    return { success: true }
  } catch (error) {
    console.error('Error verifying payment:', error)
    return { success: false, error: 'Error al verificar el pago' }
  }
}

// ==================== UPDATE ORDER STATUS (ADMIN) ====================

export async function updateOrderStatus(input: UpdateOrderStatusInput): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const validation = updateOrderStatusSchema.safeParse(input)
    if (!validation.success) {
      return { success: false, error: validation.error.issues[0]?.message || 'Datos inválidos' }
    }

    const { orderId, status, note } = validation.data
    return await performStatusTransition(orderId, status, note, session.user.id)
  } catch (error) {
    console.error('Error updating order status:', error)
    return { success: false, error: 'Error al actualizar el estado' }
  }
}

// ==================== VALID STATUS TRANSITIONS ====================

/**
 * Mapa de transiciones de estado válidas.
 * Sólo las transiciones listadas aquí están permitidas.
 */
const VALID_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ['VERIFYING', 'CANCELLED'],
  VERIFYING:       ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED:        ['PACKING', 'CANCELLED'],
  PACKING:         ['SHIPPED', 'CANCELLED'],
  SHIPPED:         ['DELIVERED'],
  DELIVERED:       [],
  CANCELLED:       [],
  REJECTED:        ['PENDING_PAYMENT'],
}

/**
 * Lógica interna para transición de estados de orden.
 * Se encarga de:
 * 1. Validar transición permitida según VALID_TRANSITIONS
 * 2. Validar trackingNumber obligatorio al marcar SHIPPED
 * 3. Gestionar Stock (Rollback al cancelar)
 * 4. Actualizar estado e historial
 * 5. Enviar correos de notificación (incluyendo solicitud de reseña al entregar)
 */
export async function performStatusTransition(
  orderId: string,
  status: UpdateOrderStatusInput['status'],
  note?: string,
  changedById?: string
): Promise<ActionResult> {
  try {
    const order = await queryOne<{ id: string; status: string; orderNumber: string; user_email: string; user_name: string | null; userId: string }>(
      `SELECT o.id, o.status, o."orderNumber", o."userId", u.email as user_email, u.name as user_name
       FROM "Order" o
       JOIN "User" u ON u.id = o."userId"
       WHERE o.id = $1`,
      [orderId]
    )

    if (!order) {
      return { success: false, error: 'Orden no encontrada' }
    }

    // ── MEJORA 4: Validar transición permitida ──────────────────────────────
    const allowedNext = VALID_TRANSITIONS[order.status] ?? []
    if (!allowedNext.includes(status)) {
      return {
        success: false,
        error: `Transición inválida: no se puede pasar de ${order.status} a ${status}`,
      }
    }

    // ── MEJORA 2: Validar trackingNumber obligatorio al marcar SHIPPED ──────
    if (status === 'SHIPPED') {
      const trackingNumber = note?.trim()
      if (!trackingNumber) {
        return {
          success: false,
          error: 'El número de rastreo es obligatorio para marcar el pedido como enviado',
        }
      }
    }

    const items = await query<{ variantId: string; quantity: number }>(
      'SELECT "variantId", quantity FROM "OrderItem" WHERE "orderId" = $1',
      [orderId]
    )

    const needsRollback = status === 'CANCELLED' &&
                          ['PENDING_PAYMENT', 'VERIFYING', 'APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED'].includes(order.status)

    if (needsRollback) {
      const client = await getClient()
      try {
        await client.query('BEGIN')

        for (const item of items) {
          await client.query(
            'UPDATE "Variant" SET stock = stock + $1, "updatedAt" = NOW() WHERE id = $2',
            [item.quantity, item.variantId]
          )
        }

        await client.query('UPDATE "Order" SET status = $1, "updatedAt" = NOW() WHERE id = $2', [status, orderId])
        await client.query(
          `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note, "changedBy")
           VALUES (gen_random_uuid()::text, $1, $2, $3, $4)`,
          [orderId, status, note ?? null, changedById ?? null]
        )
        if (changedById) {
          await client.query(
            `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
             VALUES (gen_random_uuid()::text, $1, 'UPDATE_ORDER_STATUS', 'orders', $2, $3::jsonb)`,
            [changedById, orderId, JSON.stringify({ newStatus: status, note })]
          )
        }

        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        console.error('Error in status transition tx:', error)
        return { success: false, error: 'Error al procesar el cambio de estado' }
      } finally {
        client.release()
      }
    } else {
      await execute('UPDATE "Order" SET status = $1, "updatedAt" = NOW() WHERE id = $2', [status, orderId])
      await execute(
        `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note, "changedBy")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4)`,
        [orderId, status, note ?? null, changedById ?? null]
      )
      if (changedById) {
        await execute(
          `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
           VALUES (gen_random_uuid()::text, $1, 'UPDATE_ORDER_STATUS', 'orders', $2, $3::jsonb)`,
          [changedById, orderId, JSON.stringify({ newStatus: status, note })]
        )
      }
    }

    // Send Status Email if applicable
    if (['APPROVED', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'].includes(status)) {
      const settingsResult = await getSystemSettings()
      const systemSettings = settingsResult.success ? (settingsResult.data as Record<string, unknown>) : {}
      const customTemplate = (systemSettings.orderStatusEmailTemplate as string) || undefined

      if (status === 'APPROVED') {
        // Generar factura PDF y enviarla adjunta al email de pago aprobado
        ;(async () => {
          try {
            const { generateInvoicePDF } = await import('@/lib/invoice-generator')
            const { sendApprovedInvoiceEmail } = await import('@/lib/email')

            const [orderFull, orderItems, paymentRow] = await Promise.all([
              queryOne<{
                subtotalUSD: string; shippingUSD: string; totalUSD: string; totalVES: string
                exchangeRateUsed: string; shippingAddress: Record<string, string>
              }>('SELECT "subtotalUSD","shippingUSD","totalUSD","totalVES","exchangeRateUsed","shippingAddress" FROM "Order" WHERE id = $1', [orderId]),
              query<{ productName: string; variantInfo: string; quantity: number; priceUSD: string }>(
                'SELECT "productName","variantInfo",quantity,"priceUSD" FROM "OrderItem" WHERE "orderId" = $1', [orderId]
              ),
              queryOne<{ method: string }>(
                'SELECT method FROM "Payment" WHERE "orderId" = $1 ORDER BY "createdAt" DESC LIMIT 1', [orderId]
              ),
            ])

            if (!orderFull) throw new Error('Orden no encontrada para generar factura')

            const addr = orderFull.shippingAddress as { fullName?: string; address?: string; city?: string; state?: string; phone?: string }
            const invoiceBuffer = await generateInvoicePDF({
              orderNumber: order.orderNumber,
              createdAt: new Date(),
              customer: { name: order.user_name || 'Cliente', email: order.user_email },
              shippingAddress: {
                fullName: addr.fullName || '',
                address: addr.address || '',
                city: addr.city || '',
                state: addr.state || '',
                phone: addr.phone || '',
              },
              items: orderItems.map(i => ({
                productName: i.productName,
                variantInfo: i.variantInfo || '',
                quantity: Number(i.quantity),
                priceUSD: Number(i.priceUSD),
              })),
              subtotalUSD: Number(orderFull.subtotalUSD),
              shippingUSD: Number(orderFull.shippingUSD),
              totalUSD: Number(orderFull.totalUSD),
              totalVES: Number(orderFull.totalVES),
              exchangeRateUsed: Number(orderFull.exchangeRateUsed),
              paymentMethod: paymentRow?.method || 'N/A',
            })

            await sendApprovedInvoiceEmail(
              order.user_email,
              { customerName: order.user_name || 'Cliente', orderNumber: order.orderNumber, customMessage: customTemplate },
              invoiceBuffer
            )
          } catch (err) {
            console.error('[Invoice] Error generando o enviando factura:', err)
          }
        })()
      } else {
        sendOrderStatusEmail(order.user_email, status, {
          customerName: order.user_name || 'Cliente',
          orderNumber: order.orderNumber,
          trackingInfo: status === 'SHIPPED' ? note : undefined,
          customMessage: customTemplate,
        }).catch(err => console.error('Error sending order status email:', err))
      }
    }

    // ── MEJORA 7: Solicitar reseña al llegar a DELIVERED ─────────────────────
    if (status === 'DELIVERED') {
      sendReviewRequestEmail(order.user_email, {
        customerName: order.user_name || 'Cliente',
        orderNumber: order.orderNumber,
      }).catch(err => console.error('[Email] Error enviando solicitud de reseña:', err))
    }

    // Notificar al cliente sobre el cambio de estado
    {
      const statusMessages: Partial<Record<UpdateOrderStatusInput['status'], string>> = {
        APPROVED: 'Tu pedido ha sido aprobado y está siendo preparado.',
        PACKING: 'Tu pedido está siendo empacado.',
        SHIPPED: note ? `Tu pedido está en camino. Guía: ${note}` : 'Tu pedido ha sido enviado.',
        DELIVERED: '¡Tu pedido ha sido entregado!',
        CANCELLED: 'Tu pedido ha sido cancelado.',
        VERIFYING: 'Estamos verificando tu pago.',
      }
      const userMessage = statusMessages[status]
      if (userMessage) {
        createNotification({
          userId: order.userId,
          type: 'ORDER_STATUS_CHANGE',
          title: `Pedido #${order.orderNumber}`,
          message: userMessage,
          data: { orderId: order.id, orderNumber: order.orderNumber, status },
          link: `/pedidos/${order.id}`,
        }).catch((e: unknown) => console.error('[Notifications] Error notificando cambio de estado:', e))
      }
    }

    revalidatePath(`/pedidos/${orderId}`)
    revalidatePath('/admin/orders')
    revalidatePath(`/admin/orders/${orderId}`)

    return { success: true }
  } catch (error) {
    console.error('Error in performStatusTransition:', error)
    return { success: false, error: 'Error al procesar la transición de orden' }
  }
}

// ==================== GET USER ORDERS ====================

export async function getUserOrders() {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'No autenticado', data: null }
    }

    const orders = await query<{
      id: string
      orderNumber: string
      userId: string
      status: string
      subtotalUSD: string
      shippingUSD: string
      totalUSD: string
      totalVES: string
      exchangeRateUsed: string
      shippingAddress: unknown
      isGiftPurchase: boolean
      giftWishlistId: string | null
      giftMessage: string | null
      campaignLinkId: string | null
      customerNotes: string | null
      adminNotes: string | null
      createdAt: Date
      updatedAt: Date
    }>(
      'SELECT * FROM "Order" WHERE "userId" = $1 ORDER BY "createdAt" DESC',
      [session.user.id]
    )

    const orderIds = orders.map((o) => o.id)
    const itemsMap = new Map<string, Array<{ id: string; orderId: string; variantId: string; quantity: number; priceUSD: string; productName: string; variantInfo: string }>>()
    const paymentMap = new Map<string, { method: string; status: string }>()
    const historyMap = new Map<string, Array<{ id: string; orderId: string; status: string; note: string | null; changedBy: string | null; createdAt: Date }>>()

    if (orderIds.length > 0) {
      const items = await query<{ id: string; orderId: string; variantId: string; quantity: number; priceUSD: string; productName: string; variantInfo: string }>(
        'SELECT * FROM "OrderItem" WHERE "orderId" = ANY($1::text[])',
        [orderIds]
      )
      for (const i of items) {
        const list = itemsMap.get(i.orderId) ?? []
        list.push(i)
        itemsMap.set(i.orderId, list)
      }

      const payments = await query<{ orderId: string; method: string; status: string }>(
        'SELECT "orderId", method, status FROM "Payment" WHERE "orderId" = ANY($1::text[])',
        [orderIds]
      )
      for (const p of payments) {
        paymentMap.set(p.orderId, { method: p.method, status: p.status })
      }

      const history = await query<{ id: string; orderId: string; status: string; note: string | null; changedBy: string | null; createdAt: Date }>(
        'SELECT * FROM "OrderStatusHistory" WHERE "orderId" = ANY($1::text[]) ORDER BY "createdAt" DESC',
        [orderIds]
      )
      for (const h of history) {
        const list = historyMap.get(h.orderId) ?? []
        list.push(h)
        historyMap.set(h.orderId, list)
      }
    }

    const ordersWithRelations = orders.map((o) => ({
      ...o,
      items: itemsMap.get(o.id) ?? [],
      payment: paymentMap.get(o.id) ?? null,
      statusHistory: historyMap.get(o.id) ?? [],
    }))

    return { success: true, data: ordersWithRelations }
  } catch (error) {
    console.error('Error fetching orders:', error)
    return { success: false, error: 'Error al obtener pedidos', data: null }
  }
}

// ==================== GET ORDER BY ID ====================

export async function getOrderById(orderId: string) {
  try {
    const session = await auth()
    if (!session?.user) {
      return { success: false, error: 'No autenticado', data: null }
    }

    const order = await queryOne<{
      id: string
      orderNumber: string
      userId: string
      status: string
      subtotalUSD: string
      shippingUSD: string
      totalUSD: string
      totalVES: string
      exchangeRateUsed: string
      shippingAddress: unknown
      isGiftPurchase: boolean
      giftWishlistId: string | null
      giftMessage: string | null
      campaignLinkId: string | null
      customerNotes: string | null
      adminNotes: string | null
      createdAt: Date
      updatedAt: Date
    }>('SELECT * FROM "Order" WHERE id = $1', [orderId])

    if (!order) {
      return { success: false, error: 'Orden no encontrada', data: null }
    }

    if (order.userId !== session.user.id && session.user.role !== 'ADMIN' && session.user.role !== 'STAFF') {
      return { success: false, error: 'No autorizado', data: null }
    }

    const items = await query<{ id: string; orderId: string; variantId: string; quantity: number; priceUSD: string; productName: string; variantInfo: string; product_image: string }>(
      `SELECT oi.*, p."mainImage" as product_image
       FROM "OrderItem" oi
       JOIN "Variant" v ON v.id = oi."variantId"
       JOIN "Product" p ON p.id = v."productId"
       WHERE oi."orderId" = $1`,
      [orderId]
    )
    const paymentRow = await queryOne<{
      id: string
      method: string
      status: string
      cedula: string | null
      bankOrigin: string | null
      phoneNumber: string | null
      referenceNumber: string | null
      proofImageUrl: string | null
      amountPaid: string | null
      verifiedAt: Date | null
      rejectionReason: string | null
    }>('SELECT id, method, status, cedula, "bankOrigin", "phoneNumber", "referenceNumber", "proofImageUrl", "amountPaid", "verifiedAt", "rejectionReason" FROM "Payment" WHERE "orderId" = $1', [orderId])
    const payment = paymentRow
    const statusHistory = await query<{ id: string; orderId: string; status: string; note: string | null; changedBy: string | null; createdAt: Date }>(
      'SELECT * FROM "OrderStatusHistory" WHERE "orderId" = $1 ORDER BY "createdAt" DESC',
      [orderId]
    )
    const user = await queryOne<{ id: string; name: string | null; email: string; phone: string | null; cedula: string | null }>(
      'SELECT id, name, email, phone, cedula FROM "User" WHERE id = $1',
      [order.userId]
    )

    const itemsWithVariant = items.map((item) => ({
      ...item,
      // ── T1 Fix: Mapeo explícito para evitar $NaN e imagen rota ──
      productImage: item.product_image ?? null,          // columna real del JOIN
      unitPriceUSD: Number(item.priceUSD),               // DECIMAL → number (evita $NaN)
      variant: { product: { mainImage: item.product_image } },
    }))

    let result = {
      ...order,
      items: itemsWithVariant,
      payment,
      statusHistory,
      user,
    }

    if (order.isGiftPurchase && order.userId === session.user.id && session.user.role === 'USER') {
      result = {
        ...result,
        shippingAddress: { hidden: true, message: 'Dirección oculta (compra de regalo)' },
      } as typeof result
    }

    return { success: true, data: result }
  } catch (error) {
    console.error('Error fetching order:', error)
    return { success: false, error: 'Error al obtener la orden', data: null }
  }
}
