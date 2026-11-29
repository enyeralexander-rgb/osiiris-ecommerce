import { NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'
import { rateLimit, getClientIP, rateLimitHeaders } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // Rate limit: 30 requests per minute (called by middleware on every request)
  const ip = getClientIP(request)
  const rateLimitResult = await rateLimit(`maintenance:${ip}`, { interval: 60000, limit: 30 })
  
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { maintenanceMode: false },
      { status: 429, headers: rateLimitHeaders(rateLimitResult) }
    )
  }

  try {
    const settings = await queryOne<{ maintenanceMode: boolean; maintenanceMessage: string | null }>(
      'SELECT "maintenanceMode", "maintenanceMessage" FROM "SystemSettings" WHERE id = $1',
      ['settings']
    )

    return NextResponse.json({
      maintenanceMode: settings?.maintenanceMode || false,
      maintenanceMessage: settings?.maintenanceMessage || null,
    }, { headers: rateLimitHeaders(rateLimitResult) })
  } catch (error) {
    console.error('Error fetching maintenance status:', error)
    return NextResponse.json({ maintenanceMode: false })
  }
}
