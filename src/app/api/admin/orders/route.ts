import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { query, queryOne } from '@/lib/db'
import { rateLimit, getClientIP, rateLimitHeaders } from '@/lib/rate-limit'

export async function GET(request: Request) {
  // Rate limit: 100 requests per minute for admin endpoints
  const ip = getClientIP(request)
  const rateLimitResult = await rateLimit(`admin-orders:${ip}`, { interval: 60000, limit: 100 })

  if (!rateLimitResult.success) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rateLimitResult) }
    )
  }

  try {
    const session = await auth()

    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limitParam = parseInt(searchParams.get('limit') ?? '200', 10)
    const offsetParam = parseInt(searchParams.get('offset') ?? '0', 10)
    const statusParam = searchParams.get('status') ?? ''
    const dateFrom = searchParams.get('dateFrom') ?? ''
    const dateTo   = searchParams.get('dateTo')   ?? ''

    // Sanitize pagination values
    const limit = Math.min(Math.max(1, isNaN(limitParam) ? 200 : limitParam), 500)
    const offset = Math.max(0, isNaN(offsetParam) ? 0 : offsetParam)

    const conditions: string[] = []
    const params: unknown[] = []
    let paramIdx = 1

    if (statusParam) {
      const VALID_STATUSES = ['PENDING_PAYMENT', 'VERIFYING', 'APPROVED', 'PACKING', 'SHIPPED', 'DELIVERED', 'CANCELLED']
      if (VALID_STATUSES.includes(statusParam)) {
        conditions.push(`o.status = $${paramIdx++}`)
        params.push(statusParam)
      }
    }

    // Date range filter — YYYY-MM-DD strings from <input type="date">
    if (dateFrom) {
      const fromDate = new Date(dateFrom)
      if (!isNaN(fromDate.getTime())) {
        conditions.push(`o."createdAt" >= $${paramIdx++}`)
        params.push(fromDate)
      }
    }
    if (dateTo) {
      const toDate = new Date(dateTo + 'T23:59:59.999Z')
      if (!isNaN(toDate.getTime())) {
        conditions.push(`o."createdAt" <= $${paramIdx++}`)
        params.push(toDate)
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const [rows, countRow] = await Promise.all([
      query<{
        id: string
        orderNumber: string
        status: string
        totalUSD: string
        totalVES: string
        createdAt: Date
        user_name: string | null
        user_email: string
        payment_id: string | null
      }>(
        `SELECT o.id, o."orderNumber", o.status, o."totalUSD", o."totalVES", o."createdAt",
                u.name as user_name, u.email as user_email,
                p.id as payment_id
         FROM "Order" o
         JOIN "User" u ON u.id = o."userId"
         LEFT JOIN "Payment" p ON p."orderId" = o.id
         ${whereClause}
         ORDER BY o."createdAt" DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      ),
      queryOne<{ count: string }>(
        `SELECT COUNT(*)::text as count FROM "Order" o ${whereClause}`,
        params
      ),
    ])

    const serializedOrders = rows.map((r) => ({
      id: r.id,
      orderNumber: r.orderNumber,
      status: r.status,
      totalUSD: Number(r.totalUSD),
      totalVES: Number(r.totalVES),
      createdAt: r.createdAt,
      user: { name: r.user_name, email: r.user_email },
      payment: r.payment_id ? { id: r.payment_id } : null,
    }))

    return NextResponse.json(
      {
        orders: serializedOrders,
        total: parseInt(countRow?.count ?? '0', 10),
        limit,
        offset,
      },
      { headers: rateLimitHeaders(rateLimitResult) }
    )
  } catch (error) {
    console.error('Error fetching orders:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
