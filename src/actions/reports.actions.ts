'use server'

import { query } from '@/lib/db'
import { auth } from '@/lib/auth'

interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

interface SalesReportData {
  orders: Array<{
    orderNumber: string
    date: string
    customer: string
    email: string
    status: string
    totalUSD: number
    totalVES: number
    paymentMethod: string
    items: string
  }>
  summary: {
    totalOrders: number
    totalRevenueUSD: number
    totalRevenueVES: number
    averageOrderUSD: number
  }
}

// Generar reporte de ventas
export async function generateSalesReport(
  startDate: Date,
  endDate: Date
): Promise<ActionResult<SalesReportData>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const rows = await query<{
      orderNumber: string
      createdAt: Date
      user_name: string | null
      user_email: string
      status: string
      totalUSD: string
      totalVES: string
      payment_method: string | null
      items_text: string
    }>(
      `SELECT o."orderNumber", o."createdAt", o.status, o."totalUSD"::text AS "totalUSD", o."totalVES"::text AS "totalVES",
              u.name AS user_name, u.email AS user_email, p.method AS payment_method,
              COALESCE(
                (SELECT STRING_AGG(oi."productName" || ' x' || oi.quantity::text, ', ')
                 FROM "OrderItem" oi WHERE oi."orderId" = o.id),
                ''
              ) AS items_text
       FROM "Order" o
       LEFT JOIN "User" u ON u.id = o."userId"
       LEFT JOIN "Payment" p ON p."orderId" = o.id
       WHERE o."createdAt" >= $1 AND o."createdAt" <= $2
         AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
       ORDER BY o."createdAt" DESC`,
      [startDate, endDate]
    )

    const totalRevenueUSD = rows.reduce((acc, o) => acc + Number(o.totalUSD), 0)
    const totalRevenueVES = rows.reduce((acc, o) => acc + Number(o.totalVES), 0)

    const formattedOrders = rows.map((o) => ({
      orderNumber: o.orderNumber,
      date: new Date(o.createdAt).toLocaleDateString('es-VE'),
      customer: o.user_name || 'N/A',
      email: o.user_email || 'N/A',
      status: o.status,
      totalUSD: Number(o.totalUSD),
      totalVES: Number(o.totalVES),
      paymentMethod: o.payment_method || 'N/A',
      items: o.items_text || '',
    }))

    return {
      success: true,
      data: {
        orders: formattedOrders,
        summary: {
          totalOrders: rows.length,
          totalRevenueUSD,
          totalRevenueVES,
          averageOrderUSD: rows.length > 0 ? totalRevenueUSD / rows.length : 0,
        },
      },
    }
  } catch (error) {
    console.error('Error generating sales report:', error)
    return { success: false, error: 'Error al generar el reporte' }
  }
}

interface CampaignReportData {
  campaigns: Array<{
    name: string
    slug: string
    clicks: number
    registrations: number
    purchases: number
    revenueUSD: number
    conversionRate: number
  }>
  totals: {
    totalClicks: number
    totalRegistrations: number
    totalPurchases: number
    totalRevenueUSD: number
  }
}

// Generar reporte de campañas
export async function generateCampaignReport(): Promise<ActionResult<CampaignReportData>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    const campaignList = await query<{
      name: string
      slug: string
      clicks: number
      registrations: number
      purchases: number
      revenueUSD: string
    }>(
      `SELECT name, slug, clicks, registrations, purchases, "revenueUSD"::text AS "revenueUSD"
       FROM "CampaignLink"
       ORDER BY clicks DESC`
    )

    const totals = {
      totalClicks: 0,
      totalRegistrations: 0,
      totalPurchases: 0,
      totalRevenueUSD: 0,
    }

    const formattedCampaigns = campaignList.map((c) => {
      const revenue = Number(c.revenueUSD)
      totals.totalClicks += c.clicks
      totals.totalRegistrations += c.registrations
      totals.totalPurchases += c.purchases
      totals.totalRevenueUSD += revenue

      return {
        name: c.name,
        slug: c.slug,
        clicks: c.clicks,
        registrations: c.registrations,
        purchases: c.purchases,
        revenueUSD: revenue,
        conversionRate: c.clicks > 0 ? (c.purchases / c.clicks) * 100 : 0,
      }
    })

    return {
      success: true,
      data: {
        campaigns: formattedCampaigns,
        totals,
      },
    }
  } catch (error) {
    console.error('Error generating campaign report:', error)
    return { success: false, error: 'Error al generar el reporte' }
  }
}

// =============================================================================
// Libro Mayor — Reporte unificado Web + POS (todas las transacciones)
// =============================================================================

export interface LedgerEntry {
  date: string
  type: 'WEB' | 'POS'
  reference: string      // orderNumber o POSSale.id corto
  customer: string
  paymentMethod: string
  totalUSD: number
  totalVES: number
  status: string
}

export interface LedgerReportData {
  entries: LedgerEntry[]
  summary: {
    totalWebUSD: number
    totalPosUSD: number
    totalUSD: number
    totalVES: number
    webCount: number
    posCount: number
    exchangeRate: number
  }
}

export async function generateLedgerReport(
  startDate: Date,
  endDate: Date
): Promise<ActionResult<LedgerReportData>> {
  try {
    const session = await auth()
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return { success: false, error: 'No autorizado' }
    }

    // Web orders
    const webRows = await query<{
      orderNumber: string
      createdAt: Date
      userName: string | null
      userEmail: string
      paymentMethod: string | null
      totalUSD: string
      totalVES: string
      status: string
    }>(
      `SELECT o."orderNumber", o."createdAt", o.status,
              o."totalUSD"::text AS "totalUSD", o."totalVES"::text AS "totalVES",
              u.name AS "userName", u.email AS "userEmail",
              p.method AS "paymentMethod"
       FROM "Order" o
       LEFT JOIN "User" u ON u.id = o."userId"
       LEFT JOIN "Payment" p ON p."orderId" = o.id
       WHERE o."createdAt" >= $1 AND o."createdAt" <= $2
         AND o.status IN ('APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED')
       ORDER BY o."createdAt" DESC`,
      [startDate, endDate]
    )

    // POS sales
    const posRows = await query<{
      id: string
      createdAt: Date
      totalUSD: string
      paymentMethod: string
      shiftUserName: string | null
      shiftUserEmail: string | null
    }>(
      `SELECT ps.id, ps."createdAt", ps."totalUSD"::text AS "totalUSD", ps."paymentMethod",
              u.name AS "shiftUserName", u.email AS "shiftUserEmail"
       FROM "POSSale" ps
       JOIN "CashShift" cs ON cs.id = ps."shiftId"
       LEFT JOIN "User" u ON u.id = cs."userId"
       WHERE ps."createdAt" >= $1 AND ps."createdAt" <= $2
       ORDER BY ps."createdAt" DESC`,
      [startDate, endDate]
    )

    // Tasa de cambio actual
    const settingsRow = await query<{ exchangeRateUSD: string | null }>(
      `SELECT "exchangeRateUSD" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    )
    const exchangeRate = Number(settingsRow[0]?.exchangeRateUSD ?? 40)

    // Construir entradas unificadas
    const webEntries: LedgerEntry[] = webRows.map((r) => ({
      date: new Date(r.createdAt).toLocaleDateString('es-VE'),
      type: 'WEB' as const,
      reference: r.orderNumber,
      customer: r.userName || r.userEmail || 'N/A',
      paymentMethod: r.paymentMethod || 'N/A',
      totalUSD: Number(r.totalUSD),
      totalVES: Number(r.totalVES),
      status: r.status,
    }))

    const posEntries: LedgerEntry[] = posRows.map((r) => ({
      date: new Date(r.createdAt).toLocaleDateString('es-VE'),
      type: 'POS' as const,
      reference: `POS-${r.id.slice(-8).toUpperCase()}`,
      customer: r.shiftUserName || r.shiftUserEmail || 'Cajero',
      paymentMethod: r.paymentMethod,
      totalUSD: Number(r.totalUSD),
      totalVES: Number(r.totalUSD) * exchangeRate,
      status: 'COMPLETADO',
    }))

    // Combinar y ordenar por fecha descendente
    const allEntries = [...webEntries, ...posEntries].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    const totalWebUSD = webEntries.reduce((acc, e) => acc + e.totalUSD, 0)
    const totalPosUSD = posEntries.reduce((acc, e) => acc + e.totalUSD, 0)
    const totalUSD = totalWebUSD + totalPosUSD

    return {
      success: true,
      data: {
        entries: allEntries,
        summary: {
          totalWebUSD,
          totalPosUSD,
          totalUSD,
          totalVES: totalUSD * exchangeRate,
          webCount: webEntries.length,
          posCount: posEntries.length,
          exchangeRate,
        },
      },
    }
  } catch (error) {
    console.error('Error generating ledger report:', error)
    return { success: false, error: 'Error al generar el libro mayor' }
  }
}
