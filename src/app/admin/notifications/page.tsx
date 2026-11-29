import { getAdminNotifications, markAllNotificationsRead } from '@/actions/notification.actions'
import type { AppNotification, NotificationTypeName } from '@/actions/notification.actions'
import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import { NotificationLink } from '@/components/admin/NotificationLink'

// =============================================================================
// Tipo badge config
// =============================================================================

const TYPE_LABELS: Record<NotificationTypeName, string> = {
  NEW_ORDER: 'Nuevo pedido',
  PAYMENT_VERIFIED: 'Pago verificado',
  PAYMENT_REJECTED: 'Pago rechazado',
  ORDER_STATUS: 'Estado pedido',
  ORDER_STATUS_CHANGE: 'Estado pedido',
  NEW_COMPLAINT: 'Reclamo',
  COMPLAINT_UPDATE: 'Actualización Reclamo',
  LOW_STOCK: 'Stock bajo',
  NEW_SALE_POS: 'Venta POS',
  PRODUCT_STOCK: 'Stock',
  PROMOTION: 'Promoción',
  SYSTEM: 'Sistema',
}

const TYPE_COLOR: Record<NotificationTypeName, string> = {
  NEW_ORDER: 'bg-blue-100 text-blue-700',
  PAYMENT_VERIFIED: 'bg-green-100 text-green-700',
  PAYMENT_REJECTED: 'bg-red-100 text-red-700',
  ORDER_STATUS: 'bg-purple-100 text-purple-700',
  ORDER_STATUS_CHANGE: 'bg-purple-100 text-purple-700',
  NEW_COMPLAINT: 'bg-orange-100 text-orange-700',
  COMPLAINT_UPDATE: 'bg-orange-100 text-orange-700',
  LOW_STOCK: 'bg-yellow-100 text-yellow-700',
  NEW_SALE_POS: 'bg-teal-100 text-teal-700',
  PRODUCT_STOCK: 'bg-yellow-100 text-yellow-700',
  PROMOTION: 'bg-pink-100 text-pink-700',
  SYSTEM: 'bg-gray-100 text-gray-700',
}

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// =============================================================================
// Server Action para marcar todo como leído desde la página
// =============================================================================

async function markAllAction() {
  'use server'
  await markAllNotificationsRead()
  revalidatePath('/admin/notifications')
}

// =============================================================================
// Page
// =============================================================================

export const metadata = {
  title: 'Notificaciones | Admin OSIIRIS',
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; read?: string }>
}) {
  const params = await searchParams
  const filterType = params.type
  const filterRead = params.read // 'true' | 'false' | undefined

  const allNotifications = await getAdminNotifications(100)

  // Filtrar en el servidor
  const notifications = allNotifications.filter((n) => {
    if (filterType && n.type !== filterType) return false
    if (filterRead === 'true' && !n.isRead) return false
    if (filterRead === 'false' && n.isRead) return false
    return true
  })

  const unreadCount = allNotifications.filter((n) => !n.isRead).length

  const allTypes = Array.from(
    new Set(allNotifications.map((n) => n.type))
  ) as NotificationTypeName[]

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold uppercase tracking-tight">Notificaciones</h1>
          <p className="text-sm text-[--color-muted] mt-1">
            {unreadCount > 0
              ? `${unreadCount} sin leer de ${allNotifications.length} total`
              : `${allNotifications.length} notificaciones`}
          </p>
        </div>
        {unreadCount > 0 && (
          <form action={markAllAction}>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-black text-white hover:bg-black/80 transition-colors"
            >
              Marcar todo como leído
            </button>
          </form>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <a
          href="/admin/notifications"
          className={`px-3 py-1.5 text-[10px] uppercase tracking-widest font-bold border transition-none ${
            !filterType && !filterRead
              ? 'bg-black text-white border-black'
              : 'bg-white text-black border-black/20 hover:border-black'
          }`}
        >
          Todas
        </a>
        <a
          href="/admin/notifications?read=false"
          className={`px-3 py-1.5 text-[10px] uppercase tracking-widest font-bold border transition-none ${
            filterRead === 'false'
              ? 'bg-black text-white border-black'
              : 'bg-white text-black border-black/20 hover:border-black'
          }`}
        >
          No leídas
        </a>
        {allTypes.map((type) => (
          <a
            key={type}
            href={`/admin/notifications?type=${type}`}
            className={`px-3 py-1.5 text-[10px] uppercase tracking-widest font-bold border transition-none ${
              filterType === type
                ? 'bg-black text-white border-black'
                : 'bg-white text-black border-black/20 hover:border-black'
            }`}
          >
            {TYPE_LABELS[type] ?? type}
          </a>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-black/10">
        {notifications.length === 0 ? (
          <div className="py-16 text-center text-xs text-[--color-muted] uppercase tracking-widest">
            No hay notificaciones con los filtros seleccionados
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-black/10 bg-black/[0.02]">
              <tr>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold">Tipo</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold">Título</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold hidden md:table-cell">Mensaje</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold hidden lg:table-cell">Destino</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold">Fecha</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold">Estado</th>
                <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-bold hidden sm:table-cell">Ir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {notifications.map((n: AppNotification) => (
                <tr
                  key={n.id}
                  className={`${!n.isRead ? 'bg-black/[0.015]' : ''} hover:bg-subtle transition-none`}
                >
                  {/* Tipo */}
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] uppercase tracking-widest font-bold ${
                        TYPE_COLOR[n.type] ?? 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {TYPE_LABELS[n.type] ?? n.type}
                    </span>
                  </td>

                  {/* Título */}
                  <td className="px-4 py-3">
                    <span className="text-xs font-semibold">{n.title}</span>
                  </td>

                  {/* Mensaje */}
                  <td className="px-4 py-3 hidden md:table-cell">
                    <span className="text-xs text-[--color-muted] line-clamp-2">{n.message}</span>
                  </td>

                  {/* Destino */}
                  <td className="px-4 py-3 hidden lg:table-cell">
                    <span className="text-[10px] uppercase tracking-widest text-[--color-muted]">
                      {n.role ? `Rol: ${n.role}` : n.userId ? 'Usuario' : '—'}
                    </span>
                  </td>

                  {/* Fecha */}
                  <td className="px-4 py-3">
                    <span className="text-[10px] text-[--color-muted] whitespace-nowrap">
                      {formatDate(n.createdAt)}
                    </span>
                  </td>

                  {/* Estado */}
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] uppercase tracking-widest font-bold ${
                        n.isRead
                          ? 'bg-gray-100 text-gray-400'
                          : 'bg-black text-white'
                      }`}
                    >
                      {n.isRead ? 'Leída' : 'Nueva'}
                    </span>
                  </td>

                  {/* Link */}
                  <td className="px-4 py-3 hidden sm:table-cell">
                    {n.link ? (
                      <NotificationLink id={n.id} link={n.link} isRead={n.isRead} />
                    ) : (
                      <span className="text-[10px] text-[--color-muted]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
