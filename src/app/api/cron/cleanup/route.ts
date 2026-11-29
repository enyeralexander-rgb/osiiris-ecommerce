import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { ensureInventoryIntegrity } from '@/lib/inventory'

/**
 * Manual Cleanup Endpoint — /api/cron/cleanup
 *
 * Ya no usa Vercel Cron. La limpieza automática se activa de forma "lazy"
 * desde createOrder() y getDashboardStats() mediante triggerCleanupIfNeeded().
 *
 * Este endpoint queda disponible para que un admin pueda triggear la limpieza
 * manualmente desde el panel o herramientas de debugging, sin requerir auth
 * adicional (solo accesible server-side en producción).
 */
export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session?.user || !['ADMIN', 'STAFF'].includes(session.user.role ?? '')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const startedAt = Date.now()
    const cancelledCount = await ensureInventoryIntegrity()
    const durationMs = Date.now() - startedAt

    console.log(`[Cleanup] Manual trigger: Cancelled ${cancelledCount} expired orders in ${durationMs}ms`)

    return NextResponse.json({
      ok: true,
      message: `Cancelled ${cancelledCount} expired PENDING_PAYMENT orders and restored their stock`,
      cancelled: cancelledCount,
      durationMs,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[Cleanup] Fatal error:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
