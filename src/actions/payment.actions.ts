'use server'

import { auth } from '@/lib/auth'
import { execute, queryOne, query } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { sendPaymentInstructionsEmail } from '@/lib/email'

// ==================== MANUAL PAYMENT INSTRUCTIONS ====================

export async function submitManualPaymentInstructions(
  orderId: string,
  method: 'ZELLE' | 'TRANSFERENCIA' | 'EFECTIVO'
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth()
    if (!session?.user) return { success: false, error: 'No autorizado' }

    const orderCheck = await queryOne<{
      userId: string
      status: string
      orderNumber: string
      totalUSD: string
      totalVES: string
      user_name: string | null
      user_email: string
    }>(
      `SELECT o."userId", o.status, o."orderNumber", o."totalUSD", o."totalVES",
              u.name as user_name, u.email as user_email
       FROM "Order" o
       JOIN "User" u ON u.id = o."userId"
       WHERE o.id = $1`,
      [orderId]
    )

    if (!orderCheck || orderCheck.userId !== session.user.id) {
      return { success: false, error: 'No autorizado' }
    }
    if (orderCheck.status !== 'PENDING_PAYMENT') {
      return { success: false, error: 'Esta orden no puede recibir instrucciones en este momento' }
    }

    await execute(
      `INSERT INTO "Payment" (id, "orderId", method, status, "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, 'PENDING', NOW(), NOW())`,
      [orderId, method]
    )
    await execute(
      `UPDATE "Order" SET status = 'VERIFYING', "updatedAt" = NOW() WHERE id = $1`,
      [orderId]
    )
    await execute(
      `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note)
       VALUES (gen_random_uuid()::text, $1, 'VERIFYING', $2)`,
      [orderId, `Instrucciones de pago enviadas — método: ${method}`]
    )

    // Obtener datos bancarios de la tienda para el email
    const settings = await queryOne<Record<string, string>>(
      `SELECT "zelleEmail", "zelleHolder", "bankName", "bankAccountNumber",
              "bankAccountHolder", "bankAccountCedula"
       FROM "SystemSettings" LIMIT 1`,
      []
    )

    const bankData: Array<{ label: string; value: string }> = []
    if (settings) {
      if (method === 'ZELLE') {
        if (settings.zelleEmail) bankData.push({ label: 'Email / Zelle ID', value: settings.zelleEmail })
        if (settings.zelleHolder) bankData.push({ label: 'Titular', value: settings.zelleHolder })
      } else if (method === 'TRANSFERENCIA') {
        if (settings.bankName) bankData.push({ label: 'Banco', value: settings.bankName })
        if (settings.bankAccountNumber) bankData.push({ label: 'N° Cuenta', value: settings.bankAccountNumber })
        if (settings.bankAccountHolder) bankData.push({ label: 'Titular', value: settings.bankAccountHolder })
        if (settings.bankAccountCedula) bankData.push({ label: 'RIF / Cédula', value: settings.bankAccountCedula })
      }
    }

    sendPaymentInstructionsEmail(orderCheck.user_email, {
      customerName: orderCheck.user_name || 'Cliente',
      orderNumber: orderCheck.orderNumber,
      totalUSD: Number(orderCheck.totalUSD).toFixed(2),
      totalVES: Number(orderCheck.totalVES).toLocaleString('es-VE', { minimumFractionDigits: 2 }),
      method,
      bankData,
    }).catch(err => console.error('[Email] Error enviando instrucciones de pago:', err))

    revalidatePath('/pedidos')
    return { success: true }
  } catch (error) {
    console.error('[submitManualPaymentInstructions] Error:', error)
    return { success: false, error: 'Error al procesar el pedido' }
  }
}

// ==================== STOCK ROLLBACK UTILITY ====================

export async function rollbackOrderStock(orderId: string) {
  const items = await query<{ variantId: string; quantity: number }>(
    'SELECT "variantId", quantity FROM "OrderItem" WHERE "orderId" = $1',
    [orderId]
  );
  for (const item of items) {
    await execute(
      'UPDATE "Variant" SET stock = stock + $1, "updatedAt" = NOW() WHERE id = $2',
      [item.quantity, item.variantId]
    );
  }
}

// ==================== PASARELAS DE PAGO (VERSIÓN PÚBLICA) ====================
// En esta copia pública se retiraron la integración con PayPal y la subida y
// verificación de comprobantes. Las firmas se mantienen para que el checkout compile.

const PAGOS_DESHABILITADOS = 'Los pagos en línea no están disponibles en la versión pública del código.'

export async function createPayPalOrder(_ourOrderId: string): Promise<{ orderId: string }> {
  throw new Error(PAGOS_DESHABILITADOS)
}

export async function capturePayPalOrder(_paypalOrderId: string, _ourOrderId: string) {
  return { success: false, error: PAGOS_DESHABILITADOS }
}

export async function uploadPaymentReceipt(_formData: FormData, _orderId: string) {
  return { success: false, error: PAGOS_DESHABILITADOS }
}
