'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { OrderStatusBadge } from '@/components/account/OrderStatusBadge'
import { OrderStatusEmailTemplateModal } from '@/components/admin/OrderStatusEmailTemplateModal'
import { formatCurrency } from '@/lib/currency'
import { verifyPayment } from '@/actions/order.actions'
import { toast } from 'sonner'

interface Order {
  id: string
  orderNumber: string
  status: string
  totalUSD: number
  totalVES: number
  createdAt: string
  user: {
    name: string | null
    email: string
  }
  payment?: {
    id: string
  } | null
}

const ITEMS_PER_PAGE = 10

const ORDER_STATUSES = [
  { value: '', label: 'Todos los estados' },
  { value: 'PENDING_PAYMENT', label: 'Pendiente de Pago' },
  { value: 'VERIFYING', label: 'Verificando' },
  { value: 'APPROVED', label: 'Aprobado' },
  { value: 'PACKING', label: 'Empaquetando' },
  { value: 'SHIPPED', label: 'Enviado' },
  { value: 'DELIVERED', label: 'Entregado' },
  { value: 'CANCELLED', label: 'Cancelado' },
]

// Simple inline confirmation modal
function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  confirmVariant,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  confirmVariant: 'primary' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[--color-background] border border-[--color-border] p-6 max-w-sm w-full mx-4 shadow-xl">
        <h3 className="text-lg font-bold mb-2">{title}</h3>
        <p className="text-[--color-muted] text-sm mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancelar</Button>
          <Button variant={confirmVariant === 'danger' ? 'secondary' : 'primary'} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false)

  // Quick verify confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean
    title: string
    message: string
    confirmLabel: string
    confirmVariant: 'primary' | 'danger'
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: '',
    confirmVariant: 'primary',
    onConfirm: () => {},
  })

  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const fetchOrders = useCallback(async (status: string, page: number, from: string, to: string) => {
    setLoading(true)
    try {
      const offset = (page - 1) * ITEMS_PER_PAGE
      const params = new URLSearchParams({
        limit: String(ITEMS_PER_PAGE),
        offset: String(offset),
      })
      if (status) params.set('status', status)
      if (from)   params.set('dateFrom', from)
      if (to)     params.set('dateTo', to)

      const response = await fetch(`/api/admin/orders?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setOrders(data.orders || [])
        setTotal(data.total || 0)
      }
    } catch (error) {
      console.error('Error fetching orders:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrders(statusFilter, currentPage, dateFrom, dateTo)
  }, [statusFilter, currentPage, dateFrom, dateTo, fetchOrders])

  const handleStatusChange = (newStatus: string) => {
    setStatusFilter(newStatus)
    setCurrentPage(1)
  }

  const handleDateChange = (field: 'from' | 'to', value: string) => {
    if (field === 'from') setDateFrom(value)
    else setDateTo(value)
    setCurrentPage(1)
  }

  const closeConfirmModal = () =>
    setConfirmModal(prev => ({ ...prev, isOpen: false }))

  // MEJORA 6: Quick approve/reject from list
  const handleQuickAction = (
    order: Order,
    action: 'approve' | 'reject'
  ) => {
    const paymentId = order.payment?.id
    if (!paymentId) {
      toast.error('No se encontró el pago asociado a este pedido')
      return
    }

    const isApprove = action === 'approve'

    setConfirmModal({
      isOpen: true,
      title: isApprove ? 'Aprobar pago' : 'Rechazar pago',
      message: isApprove
        ? `¿Confirmas que deseas aprobar el pago del pedido #${order.orderNumber}?`
        : `¿Confirmas que deseas rechazar el pago del pedido #${order.orderNumber}? El cliente deberá enviar un nuevo comprobante.`,
      confirmLabel: isApprove ? 'Aprobar' : 'Rechazar',
      confirmVariant: isApprove ? 'primary' : 'danger',
      onConfirm: async () => {
        closeConfirmModal()
        setActionLoading(order.id)
        try {
          const result = await verifyPayment({
            paymentId,
            action,
            rejectionReason: isApprove ? undefined : 'Rechazado desde lista de pedidos',
          })
          if (result.success) {
            toast.success(isApprove ? 'Pago aprobado' : 'Pago rechazado')
            fetchOrders(statusFilter, currentPage, dateFrom, dateTo)
          } else {
            toast.error(result.error || 'Error al procesar la acción')
          }
        } catch {
          toast.error('Error inesperado')
        } finally {
          setActionLoading(null)
        }
      },
    })
  }

  // Client-side search filter (over the current page results only for instant feedback)
  const filteredOrders = useMemo(() => {
    if (!searchTerm) return orders
    return orders.filter(order => {
      return (
        order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (order.user.name?.toLowerCase() || '').includes(searchTerm.toLowerCase())
      )
    })
  }, [orders, searchTerm])

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE)
  const paginatedOrders = filteredOrders

  return (
    <div className="space-y-6">
      <ConfirmModal {...confirmModal} onCancel={closeConfirmModal} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gestión de Pedidos</h1>
          <p className="text-[--color-muted]">
            Administra y procesa los pedidos de clientes
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm text-[--color-muted] hidden sm:block">
            {filteredOrders.length} pedidos
          </div>
          <Button variant="secondary" onClick={() => setIsTemplateModalOpen(true)}>
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Modificar Plantilla Email
          </Button>
        </div>
      </div>

      <OrderStatusEmailTemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
      />

      {/* Filtros */}
      <Card variant="glass">
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Buscar por número, cliente o email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="px-4 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors text-[--color-foreground]"
            >
              {ORDER_STATUSES.map(status => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </select>
            {/* MEJORA 5: Filtros por rango de fechas */}
            <div className="flex gap-2 items-center">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => handleDateChange('from', e.target.value)}
                title="Fecha desde"
                className="px-3 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors text-[--color-foreground] text-sm"
              />
              <span className="text-[--color-muted] text-sm hidden sm:inline">—</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => handleDateChange('to', e.target.value)}
                title="Fecha hasta"
                className="px-3 py-3 rounded-none bg-subtle border border-[--color-border] focus:border-[--color-accent] focus:outline-none transition-colors text-[--color-foreground] text-sm"
              />
              {(dateFrom || dateTo) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setDateFrom(''); setDateTo(''); setCurrentPage(1) }}
                  title="Limpiar fechas"
                >
                  x
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>Pedidos {statusFilter ? `- ${ORDER_STATUSES.find(s => s.value === statusFilter)?.label}` : ''}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin w-8 h-8 border-2 border-[--color-accent] border-t-transparent rounded-full mx-auto" />
              <p className="mt-2 text-[--color-muted]">Cargando pedidos...</p>
            </div>
          ) : paginatedOrders.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-[--color-muted]">
                {searchTerm || statusFilter || dateFrom || dateTo
                  ? 'No se encontraron pedidos con estos filtros'
                  : 'No hay pedidos todavía'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[--color-border]">
                      <th className="text-left py-3 px-4 font-medium">Pedido</th>
                      <th className="text-left py-3 px-4 font-medium">Cliente</th>
                      <th className="text-left py-3 px-4 font-medium">Estado</th>
                      <th className="text-left py-3 px-4 font-medium">Total</th>
                      <th className="text-left py-3 px-4 font-medium">Fecha</th>
                      <th className="text-right py-3 px-4 font-medium">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedOrders.map((order) => (
                      <tr key={order.id} className="border-b border-[--color-border] hover:bg-subtle">
                        <td className="py-3 px-4 font-mono text-sm">{order.orderNumber}</td>
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-medium">{order.user.name || 'Sin nombre'}</p>
                            <p className="text-sm text-[--color-muted]">{order.user.email}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-bold">{formatCurrency(order.totalUSD, 'USD')}</p>
                            <p className="text-sm text-[--color-muted]">{formatCurrency(order.totalVES, 'VES')}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm">
                          {new Date(order.createdAt).toLocaleDateString('es-VE')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* MEJORA 6: Botones de verificación rápida — solo para VERIFYING */}
                            {order.status === 'VERIFYING' && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={actionLoading === order.id}
                                  onClick={() => handleQuickAction(order, 'approve')}
                                  className="text-green-500 hover:text-green-400 border border-green-500/30 hover:border-green-400"
                                  title="Aprobar pago"
                                >
                                  {actionLoading === order.id ? '...' : 'Aprobar'}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={actionLoading === order.id}
                                  onClick={() => handleQuickAction(order, 'reject')}
                                  className="text-red-400 hover:text-red-300 border border-red-400/30 hover:border-red-300"
                                  title="Rechazar pago"
                                >
                                  {actionLoading === order.id ? '...' : 'Rechazar'}
                                </Button>
                              </>
                            )}
                            <Link href={`/admin/orders/${order.id}`}>
                              <Button variant="ghost" size="sm">Ver Detalles</Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Paginación */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-[--color-border]">
                  <p className="text-sm text-[--color-muted]">
                    Página {currentPage} de {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      Anterior
                    </Button>
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      const page = currentPage <= 3
                        ? i + 1
                        : currentPage >= totalPages - 2
                          ? totalPages - 4 + i
                          : currentPage - 2 + i
                      if (page < 1 || page > totalPages) return null
                      return (
                        <Button
                          key={page}
                          variant={currentPage === page ? 'primary' : 'ghost'}
                          size="sm"
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </Button>
                      )
                    })}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Siguiente
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
