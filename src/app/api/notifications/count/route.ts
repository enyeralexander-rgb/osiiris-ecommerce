import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { queryOne } from '@/lib/db'

// GET /api/notifications/count — conteo de notificaciones no leídas
export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ unread: 0 })
    }

    const row = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count
       FROM "Notification"
       WHERE "isRead" = false
         AND (
           "userId" = $1
           OR "role" = $2
           OR "role" = 'ADMIN'
         )`,
      [session.user.id, session.user.role]
    )

    return NextResponse.json({ unread: Number(row?.count ?? 0) })
  } catch (err) {
    console.error('[API /notifications/count] GET error:', err)
    return NextResponse.json({ unread: 0 })
  }
}
