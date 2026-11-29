'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'

// =============================================================================
// Tipos
// =============================================================================

export type NotificationTypeName =
  | 'ORDER_STATUS'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'PRODUCT_STOCK'
  | 'PROMOTION'
  | 'SYSTEM'
  | 'NEW_ORDER'
  | 'ORDER_STATUS_CHANGE'
  | 'NEW_COMPLAINT'
  | 'LOW_STOCK'
  | 'NEW_SALE_POS'
  | 'COMPLAINT_UPDATE'

export interface AppNotification {
  id: string
  userId: string | null
  role: string | null
  type: NotificationTypeName
  title: string
  message: string
  data: Record<string, unknown> | null
  isRead: boolean
  readAt: Date | null
  createdAt: Date
  link?: string | null
}

export interface CreateNotificationInput {
  userId?: string
  role?: string
  type: NotificationTypeName
  title: string
  message: string
  data?: Record<string, unknown>
  link?: string
}

// =============================================================================
// createNotification — uso interno del sistema
// =============================================================================

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await execute(
      `INSERT INTO "Notification" (id, "userId", "role", type, title, message, data, "link", "isRead", "createdAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6::jsonb, $7, false, NOW())`,
      [
        input.userId ?? null,
        input.role ?? null,
        input.type,
        input.title,
        input.message,
        input.data ? JSON.stringify(input.data) : null,
        input.link ?? null,
      ]
    )
  } catch (err) {
    // Las notificaciones nunca deben hacer fallar la acción principal
    console.error('[Notifications] Error al crear notificación:', err)
  }
}

// =============================================================================
// getMyNotifications — notificaciones para el usuario autenticado
// =============================================================================

export async function getMyNotifications(limit = 20): Promise<AppNotification[]> {
  try {
    const session = await auth()
    if (!session?.user?.id) return []

    const rows = await query<AppNotification>(
      `SELECT id, "userId", "role", type, title, message, data, "link", "isRead", "readAt", "createdAt"
       FROM "Notification"
       WHERE "userId" = $1
       ORDER BY "createdAt" DESC
       LIMIT $2`,
      [session.user.id, limit]
    )

    return rows
  } catch (err) {
    console.error('[Notifications] getMyNotifications error:', err)
    return []
  }
}

// =============================================================================
// getAdminNotifications — notificaciones para admins/staff (por rol)
// =============================================================================

export async function getAdminNotifications(limit = 20): Promise<AppNotification[]> {
  try {
    const session = await auth()
    if (!session?.user?.id) return []

    const userRole = session.user.role as string

    const rows = await query<AppNotification>(
      `SELECT id, "userId", "role", type, title, message, data, "link", "isRead", "readAt", "createdAt"
       FROM "Notification"
       WHERE (
         "role" = $1
         OR "role" = 'ADMIN'
         OR "userId" = $2
       )
       ORDER BY "createdAt" DESC
       LIMIT $3`,
      [userRole, session.user.id, limit]
    )

    return rows
  } catch (err) {
    console.error('[Notifications] getAdminNotifications error:', err)
    return []
  }
}

// =============================================================================
// markNotificationRead
// =============================================================================

export async function markNotificationRead(id: string): Promise<void> {
  try {
    const session = await auth()
    if (!session?.user?.id) return

    await execute(
      `UPDATE "Notification"
       SET "isRead" = true, "readAt" = NOW()
       WHERE id = $1
         AND (
           "userId" = $2
           OR "role" = $3
         )`,
      [id, session.user.id, session.user.role]
    )
  } catch (err) {
    console.error('[Notifications] markNotificationRead error:', err)
  }
}

// =============================================================================
// markAllNotificationsRead
// =============================================================================

export async function markAllNotificationsRead(): Promise<void> {
  try {
    const session = await auth()
    if (!session?.user?.id) return

    await execute(
      `UPDATE "Notification"
       SET "isRead" = true, "readAt" = NOW()
       WHERE "isRead" = false
         AND (
           "userId" = $1
           OR "role" = $2
         )`,
      [session.user.id, session.user.role]
    )
  } catch (err) {
    console.error('[Notifications] markAllNotificationsRead error:', err)
  }
}

// =============================================================================
// getUnreadCount
// =============================================================================

export async function getUnreadCount(): Promise<number> {
  try {
    const session = await auth()
    if (!session?.user?.id) return 0

    const row = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count
       FROM "Notification"
       WHERE "isRead" = false
         AND (
           "userId" = $1
           OR "role" = $2
         )`,
      [session.user.id, session.user.role]
    )

    return Number(row?.count ?? 0)
  } catch (err) {
    console.error('[Notifications] getUnreadCount error:', err)
    return 0
  }
}
