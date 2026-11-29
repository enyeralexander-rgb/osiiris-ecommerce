import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { execute } from '@/lib/db'

// PATCH /api/notifications/[id] — marcar notificación como leída
export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { id } = await params

    await execute(
      `UPDATE "Notification"
       SET "isRead" = true, "readAt" = NOW()
       WHERE id = $1
         AND (
           "userId" = $2
           OR "role" = $3
           OR "role" = 'ADMIN'
         )`,
      [id, session.user.id, session.user.role]
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[API /notifications/[id]] PATCH error:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
