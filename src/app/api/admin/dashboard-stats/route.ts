import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getDashboardStats } from '@/actions/admin.actions'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user || !['ADMIN', 'STAFF'].includes(session.user.role ?? '')) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 })
    }

    const period = (request.nextUrl.searchParams.get('period') ?? '7d') as 'today' | '7d' | '30d'
    const validPeriods = ['today', '7d', '30d']
    if (!validPeriods.includes(period)) {
      return NextResponse.json({ success: false, error: 'Período inválido' }, { status: 400 })
    }

    const result = await getDashboardStats(period)
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    })
  } catch (error) {
    console.error('[API] dashboard-stats error:', error)
    return NextResponse.json({ success: false, error: 'Error interno' }, { status: 500 })
  }
}
