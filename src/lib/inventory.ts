import { query, execute, getClient } from '@/lib/db'

/**
 * In-memory throttle timestamp: tracks when ensureInventoryIntegrity last ran.
 * Each serverless instance maintains its own state — max once every 30 min per instance.
 * This is intentional: avoids DB overhead while still catching stale orders regularly.
 */
let _lastCleanupRun: number | null = null
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes

/**
 * Triggers ensureInventoryIntegrity() at most once every 30 minutes.
 * Safe to call fire-and-forget from any Server Action or page.
 * Never throws — silently fails to avoid blocking user flow.
 */
export async function triggerCleanupIfNeeded(): Promise<void> {
  try {
    const now = Date.now()
    if (_lastCleanupRun !== null && now - _lastCleanupRun < CLEANUP_INTERVAL_MS) {
      return // Still within throttle window
    }

    // Update timestamp BEFORE running to prevent parallel race conditions
    _lastCleanupRun = now

    // Fire-and-forget — does not block caller
    ensureInventoryIntegrity().catch(e =>
      console.error('[Cleanup] Error en auto-trigger:', e)
    )
  } catch (e) {
    // Silently fail — never block user flow
    console.warn('[Cleanup] triggerCleanupIfNeeded falló silenciosamente:', e)
  }
}

/**
 * Passive Maintenance / Lazy Cleanup: Auto-cancels orders stuck in PENDING_PAYMENT > 30 minutes
 * and restores their stock to the inventory.
 * Can be called safely from anywhere (Middleware, Server Actions, Page rendering).
 */
export async function ensureInventoryIntegrity() {
  try {
    // Single query to find expired orders
    const expiredOrders = await query<{ id: string; orderNumber: string }>(
      `SELECT id, "orderNumber" FROM "Order" 
       WHERE status = 'PENDING_PAYMENT' 
       AND "createdAt" < NOW() - INTERVAL '30 minutes'`
    );

    if (expiredOrders.length === 0) return 0;

    let cancelledCount = 0;

    for (const order of expiredOrders) {
      const client = await getClient();
      try {
        await client.query('BEGIN');

        const items = await client.query<{ variantId: string; quantity: number }>(
          'SELECT "variantId", quantity FROM "OrderItem" WHERE "orderId" = $1',
          [order.id]
        );

        for (const item of items.rows) {
          await client.query(
            'UPDATE "Variant" SET stock = stock + $1, "updatedAt" = NOW() WHERE id = $2',
            [item.quantity, item.variantId]
          );
        }

        await client.query('UPDATE "Order" SET status = \'CANCELLED\', "updatedAt" = NOW() WHERE id = $1', [order.id]);

        await client.query(
          `UPDATE "Payment" SET status = 'REJECTED', "rejectionReason" = 'Timeout: Pago no recibido en 30 min', "updatedAt" = NOW()
           WHERE "orderId" = $1 AND status = 'PENDING'`,
          [order.id]
        );

        await client.query(
          `INSERT INTO "OrderStatusHistory" (id, "orderId", status, note)
           VALUES (gen_random_uuid()::text, $1, 'CANCELLED', 'Cancelado automáticamente: Timeout de pago (30 min) — Stock restaurado')`,
          [order.id]
        );

        await client.query('COMMIT');
        cancelledCount++;
        console.log(`Passive Maintenance: Auto-cancelled order ${order.orderNumber} (timeout)`);
      } catch (orderError) {
        await client.query('ROLLBACK');
        console.error(`Passive Maintenance: Failed to cancel order ${order.orderNumber}:`, orderError);
      } finally {
        client.release();
      }
    }

    return cancelledCount;
  } catch (error) {
    console.error('Passive Maintenance Error:', error);
    return 0; // Silently fail so it doesn't break user flow
  }
}
