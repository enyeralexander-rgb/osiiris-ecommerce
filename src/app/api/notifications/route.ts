import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { query } from '@/lib/db'
import { AppNotification } from '@/actions/notification.actions'

// GET /api/notifications — últimas notificaciones del usuario/rol autenticado
export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limitParam = searchParams.get('limit')
    const limit = Math.min(Number(limitParam ?? 20), 50)

    const isAdmin = ['ADMIN', 'STAFF'].includes(session.user.role ?? '')

    const rows = await query<AppNotification>(
      `SELECT id, "userId", "role", type, title, message, data, "link", "isRead", "readAt", "createdAt"
       FROM "Notification"
       WHERE (
         "userId" = $1
         ${isAdmin ? 'OR "role" = $2 OR "role" = \'ADMIN\'' : ''}
       )
       ORDER BY "createdAt" DESC
       LIMIT $3`,
      isAdmin ? [session.user.id, session.user.role, limit] : [session.user.id, limit]
    )

    return NextResponse.json({ notifications: rows })
  } catch (err) {
    console.error('[API /notifications] GET error:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
