'use server'

import { query, queryOne, execute } from '@/lib/db'
import { auth } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { createNotification } from './notification.actions'

export interface ActionResult<T = null> {
  success: boolean
  data?: T
  error?: string
}

async function checkAdminAccess() {
  const session = await auth()
  if (!session?.user) return { authorized: false, error: 'No autenticado' }
  if (session.user.role !== 'ADMIN' && session.user.role !== 'STAFF') {
    return { authorized: false, error: 'No autorizado' }
  }
  return { authorized: true, userId: session.user.id }
}

async function createAuditLog(params: {
  adminId: string
  action: string
  targetResource: string
  targetId: string | null
  details?: Record<string, unknown>
}) {
  await execute(
    `INSERT INTO "AuditLog" (id, "adminId", action, "targetResource", "targetId", details)
     VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5::jsonb)`,
    [
      params.adminId,
      params.action,
      params.targetResource,
      params.targetId,
      params.details ? JSON.stringify(params.details) : null,
    ]
  )
}

/** Enviar un reclamo desde el storefront (usuario autenticado) */
export async function submitComplaint(input: {
  subject: string
  message: string
  orderId?: string
  priority?: string
}): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await auth()
    if (!session?.user?.id) return { success: false, error: 'No autenticado' }

    if (!input.subject?.trim()) return { success: false, error: 'El asunto es requerido' }
    if (!input.message?.trim()) return { success: false, error: 'El mensaje es requerido' }

    // Limitar a 5 reclamos activos
    const activeCount = await queryOne<{ count: string }>(
      'SELECT COUNT(*) as count FROM "Complaint" WHERE "userId" = $1 AND status NOT IN (\'RESOLVED\', \'CLOSED\')',
      [session.user.id]
    )
    if (activeCount && parseInt(activeCount.count) >= 5) {
      return { success: false, error: 'Has alcanzado el límite máximo de 5 reclamos activos. Por favor espera a que resolvamos los anteriores.' }
    }

    const complaintId = await queryOne<{ id: string }>(
      `INSERT INTO "Complaint" (id, "userId", "orderId", subject, message, status, priority, "createdAt", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, 'PENDING'::"ComplaintStatus", $5::"ComplaintPriority", NOW(), NOW())
       RETURNING id`,
      [
        session.user.id,
        input.orderId ?? null,
        input.subject.trim(),
        input.message.trim(),
        input.priority ?? 'MEDIUM',
      ]
    )

    if (!complaintId) return { success: false, error: 'Error al crear el reclamo' }

    // Notificar a ADMIN del nuevo reclamo (fire-and-forget, nunca debe fallar la acción)
    createNotification({
      role: 'ADMIN',
      type: 'NEW_COMPLAINT',
      title: 'Nuevo reclamo recibido',
      message: `${session.user.name || session.user.email}: "${input.subject.trim()}"`,
      data: { complaintId: complaintId.id, userId: session.user.id },
      link: '/admin/complaints',
    }).catch((e: unknown) => console.error('[Notifications] Error notificando nuevo reclamo:', e))

    revalidatePath('/admin/complaints')
    return { success: true, data: { id: complaintId.id } }
  } catch (error) {
    console.error('Error submitting complaint:', error)
    return { success: false, error: 'Error al enviar el reclamo' }
  }
}

export async function getComplaints(filter?: { status?: string }) {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    const statusFilter = filter?.status && filter.status !== 'all' ? filter.status : null

    const complaints = await query<{
      id: string
      userId: string
      orderId: string | null
      subject: string
      message: string
      status: string
      priority: string
      response: string | null
      respondedBy: string | null
      respondedAt: Date | null
      createdAt: Date
      updatedAt: Date
      user_name: string | null
      user_email: string
      order_orderNumber: string | null
      order_totalUSD: string | null
    }>(
      `SELECT c.id, c."userId", c."orderId", c.subject, c.message, c.status, c.priority,
              c.response, c."respondedBy", c."respondedAt", c."createdAt", c."updatedAt",
              u.name AS user_name, u.email AS user_email,
              o."orderNumber" AS order_orderNumber, o."totalUSD"::text AS order_totalUSD
       FROM "Complaint" c
       LEFT JOIN "User" u ON u.id = c."userId"
       LEFT JOIN "Order" o ON o.id = c."orderId"
       ${statusFilter ? `WHERE c.status = $1` : ''}
       ORDER BY c."createdAt" DESC`,
      statusFilter ? [statusFilter] : []
    )

    let messages: Array<{
      id: string
      complaintId: string
      senderId: string
      message: string
      isAdmin: boolean
      createdAt: Date
    }> = []
    if (complaints.length > 0) {
      messages = await query(
        `SELECT id, "complaintId", "senderId", message, "isAdmin", "createdAt"
         FROM "ComplaintMessage"
         WHERE "complaintId" = ANY($1::text[])
         ORDER BY "createdAt" ASC`,
        [complaints.map((c) => c.id)]
      )
    }

    const messagesByComplaint = messages.reduce<Record<string, typeof messages>>((acc, m) => {
      if (!acc[m.complaintId]) acc[m.complaintId] = []
      acc[m.complaintId].push(m)
      return acc
    }, {})

    const data = complaints.map((c) => ({
      id: c.id,
      userId: c.userId,
      orderId: c.orderId,
      subject: c.subject,
      message: c.message,
      status: c.status,
      priority: c.priority,
      response: c.response,
      respondedBy: c.respondedBy,
      respondedAt: c.respondedAt ? new Date(c.respondedAt).toISOString() : null,
      createdAt: new Date(c.createdAt).toISOString(),
      updatedAt: new Date(c.updatedAt).toISOString(),
      user: {
        name: c.user_name,
        email: c.user_email,
      },
      order: c.order_orderNumber
        ? {
            orderNumber: c.order_orderNumber,
            totalUSD: c.order_totalUSD ? Number(c.order_totalUSD) : null,
          }
        : null,
      messages: (messagesByComplaint[c.id] || []).map(m => ({
        ...m,
        createdAt: new Date(m.createdAt).toISOString()
      })),
    }))

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching complaints:', error)
    return { success: false, error: 'Error al cargar reclamos' }
  }
}

export async function updateComplaintStatus(id: string, status: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    await execute(
      `UPDATE "Complaint" SET status = $1::"ComplaintStatus", "updatedAt" = NOW()
       WHERE id = $2`,
      [status, id]
    )

    await createAuditLog({
      adminId: access.userId!,
      action: 'UPDATE_COMPLAINT_STATUS',
      targetResource: 'complaints',
      targetId: id,
      details: { status },
    })

    revalidatePath('/admin/complaints')
    return { success: true }
  } catch (error) {
    console.error('Error updating complaint status:', error)
    return { success: false, error: 'Error al actualizar estado' }
  }
}

export async function replyToComplaint(id: string, message: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    if (!message.trim()) return { success: false, error: 'El mensaje no puede estar vacío' }

    await execute(
      `INSERT INTO "ComplaintMessage" (id, "complaintId", "senderId", message, "isAdmin")
       VALUES (gen_random_uuid()::text, $1, $2, $3, true)`,
      [id, access.userId!, message]
    )

    const complaint = await queryOne<{ status: string; userId: string }>(
      `SELECT status, "userId" FROM "Complaint" WHERE id = $1`,
      [id]
    )

    const updates: string[] = ['"updatedAt" = NOW()', '"response" = $2', '"respondedBy" = $3', '"respondedAt" = NOW()']
    const params: unknown[] = [id, message, access.userId!]

    if (complaint?.status === 'PENDING') {
      updates.push('status = \'IN_PROGRESS\'::"ComplaintStatus"')
    }

    await execute(
      `UPDATE "Complaint" SET ${updates.join(', ')} WHERE id = $1`,
      params
    )

    await createAuditLog({
      adminId: access.userId!,
      action: 'REPLY_COMPLAINT',
      targetResource: 'complaints',
      targetId: id,
    })

    const userId = complaint?.userId
    if (userId) {
      createNotification({
        userId,
        type: 'COMPLAINT_UPDATE',
        title: 'Nueva respuesta a tu reclamo',
        message: 'Has recibido una respuesta del equipo de soporte.',
        data: { complaintId: id },
        link: `/?complaint=${id}` // Floating widget
      }).catch((e: unknown) => console.error('[Notifications] Error notificando respuesta a usuario:', e))
    }

    revalidatePath('/admin/complaints')
    return { success: true }
  } catch (error) {
    console.error('Error replying to complaint:', error)
    return { success: false, error: 'Error al enviar respuesta' }
  }
}

export async function deleteComplaint(id: string): Promise<ActionResult> {
  try {
    const access = await checkAdminAccess()
    if (!access.authorized) return { success: false, error: access.error }

    await execute(`DELETE FROM "Complaint" WHERE id = $1`, [id])

    await createAuditLog({
      adminId: access.userId!,
      action: 'DELETE_COMPLAINT',
      targetResource: 'complaints',
      targetId: id,
    })

    revalidatePath('/admin/complaints')
    return { success: true }
  } catch (error) {
    console.error('Error deleting complaint:', error)
    return { success: false, error: 'Error al eliminar reclamo' }
  }
}

// =============================================================================
// FRONTEND / USUARIO
// =============================================================================

export async function getUserComplaints() {
  try {
    const session = await auth()
    if (!session?.user?.id) return { success: false, error: 'No autenticado' }

    const complaints = await query<{
      id: string
      orderId: string | null
      subject: string
      message: string
      status: string
      priority: string
      createdAt: Date
      updatedAt: Date
      order_orderNumber: string | null
    }>(
      `SELECT c.id, c."orderId", c.subject, c.message, c.status, c.priority,
              c."createdAt", c."updatedAt",
              o."orderNumber" AS order_orderNumber
       FROM "Complaint" c
       LEFT JOIN "Order" o ON o.id = c."orderId"
       WHERE c."userId" = $1 AND c.status NOT IN ('RESOLVED', 'CLOSED')
       ORDER BY c."createdAt" DESC`,
      [session.user.id]
    )

    let messages: Array<{
      id: string
      complaintId: string
      senderId: string
      message: string
      isAdmin: boolean
      createdAt: Date
    }> = []
    if (complaints.length > 0) {
      messages = await query(
        `SELECT id, "complaintId", "senderId", message, "isAdmin", "createdAt"
         FROM "ComplaintMessage"
         WHERE "complaintId" = ANY($1::text[])
         ORDER BY "createdAt" ASC`,
        [complaints.map((c) => c.id)]
      )
    }

    const messagesByComplaint = messages.reduce<Record<string, typeof messages>>((acc, m) => {
      if (!acc[m.complaintId]) acc[m.complaintId] = []
      acc[m.complaintId].push(m)
      return acc
    }, {})

    const data = complaints.map((c) => ({
      id: c.id,
      orderId: c.orderId,
      subject: c.subject,
      message: c.message,
      status: c.status,
      priority: c.priority,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      order: c.order_orderNumber ? { orderNumber: c.order_orderNumber } : null,
      messages: messagesByComplaint[c.id] || [],
    }))

    return { success: true, data }
  } catch (error) {
    console.error('Error fetching user complaints:', error)
    return { success: false, error: 'Error al cargar tus reclamos' }
  }
}

export async function sendUserMessage(complaintId: string, message: string): Promise<ActionResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) return { success: false, error: 'No autenticado' }

    if (!message.trim()) return { success: false, error: 'El mensaje no puede estar vacío' }

    const complaint = await queryOne<{ id: string }>(
      `SELECT id FROM "Complaint" WHERE id = $1 AND "userId" = $2`,
      [complaintId, session.user.id]
    )

    if (!complaint) return { success: false, error: 'Reclamo no encontrado' }

    await execute(
      `INSERT INTO "ComplaintMessage" (id, "complaintId", "senderId", message, "isAdmin")
       VALUES (gen_random_uuid()::text, $1, $2, $3, false)`,
      [complaintId, session.user.id, message]
    )

    await execute(
      `UPDATE "Complaint" SET "updatedAt" = NOW() WHERE id = $1`,
      [complaintId]
    )

    createNotification({
      role: 'ADMIN',
      type: 'NEW_COMPLAINT',
      title: 'Nuevo mensaje en reclamo',
      message: `El usuario ha respondido al reclamo.`,
      data: { complaintId },
      link: '/admin/complaints',
    }).catch((e: unknown) => console.error('[Notifications] Error notificando mensaje de usuario:', e))

    return { success: true }
  } catch (error) {
    console.error('Error enviando mensaje de usuario:', error)
    return { success: false, error: 'Error al enviar mensaje' }
  }
}
