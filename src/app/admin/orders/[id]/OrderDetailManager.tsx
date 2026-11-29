'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { OrderStatusBadge } from '@/components/account/OrderStatusBadge'
import { formatCurrency } from '@/lib/currency'
import { updateOrderStatus } from '@/actions/order.actions'
import { toast } from 'sonner'
import { formatDateVE, formatDateTimeVE } from '@/lib/date'

interface OrderItem {
  id: string
  quantity: number
  priceUSD: number
  productName: string
  variantInfo: string
  productImage: string
}

interface Payment {
  id: string
  method: string
  status: string
  cedula: string | null
  bankOrigin: string | null
  phoneNumber: string | null
  referenceNumber: string | null
  proofImageUrl: string | null
  amountPaid: number | null
  verifiedAt: string | null | undefined
  rejectionReason: string | null
}

interface StatusHistory {
  id: string
  status: string
  note: string | null
  createdAt: string
}

interface Order {
  id: string
  orderNumber: string
  status: string
  subtotalUSD: number
  shippingUSD: number
  totalUSD: number
  totalVES: number
  exchangeRateUsed: number
  shippingAddress: Record<string, string>
  isGiftPurchase: boolean
  giftMessage: string | null
  customerNotes: string | null
  adminNotes: string | null
  createdAt: string
  user: {
    id: string
    name: string | null
    email: string
    phone: string | null
    cedula: string | null
  }
  items: OrderItem[]
  payment: Payment | null
  statusHistory: StatusHistory[]
}

interface OrderDetailManagerProps {
  order: Order
}

const orderStatuses = [
  { value: 'PENDING_PAYMENT', label: 'Pendiente de Pago', color: 'yellow' },
  { value: 'VERIFYING', label: 'Verificando', color: 'orange' },
  { value: 'APPROVED', label: 'Aprobado', color: 'green' },
  { value: 'PACKING', label: 'Empaquetando', color: 'blue' },
  { value: 'SHIPPED', label: 'Enviado', color: 'purple' },
  { value: 'DELIVERED', label: 'Entregado', color: 'green' },
  { value: 'CANCELLED', label: 'Cancelado', color: 'red' },
]

export function OrderDetailManager({ order: initialOrder }: OrderDetailManagerProps) {
  const [order, setOrder] = useState(initialOrder)
  const [isUpdating, setIsUpdating] = useState(false)
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [showReceiptModal, setShowReceiptModal] = useState(false)
  const [newStatus, setNewStatus] = useState(order.status)
  const [statusNote, setStatusNote] = useState('')

  const handleUpdateStatus = async () => {
    if (newStatus === order.status) {
      setShowStatusModal(false)
      return
    }

    if (newStatus === 'SHIPPED' && !statusNote.trim()) {
      toast.error('El número de rastreo es obligatorio para envíos')
      return
    }

    setIsUpdating(true)
    try {
      const result = await updateOrderStatus({
        orderId: order.id,
        status: newStatus as 'PENDING_PAYMENT' | 'VERIFYING' | 'APPROVED' | 'PACKING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED',
        note: statusNote,
      })

      if (result.success) {
        setOrder(prev => ({
          ...prev,
          status: newStatus,
          statusHistory: [
            {
              id: crypto.randomUUID(),
              status: newStatus,
              note: statusNote || null,
              createdAt: new Date().toISOString(),
            },
            ...prev.statusHistory,
          ],
        }))
        setShowStatusModal(false)
        setStatusNote('')
        toast.success('Estado actualizado correctamente')
      } else {
        toast.error(result.error || 'Error al actualizar')
      }
    } catch {
      toast.error('Error al actualizar el estado')
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/orders">
            <Button variant="ghost" size="sm">
              ← Volver
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Pedido {order.orderNumber}</h1>
            <p className="text-[--color-muted]">
              {formatDateVE(order.createdAt, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <OrderStatusBadge status={order.status} />
          <Button onClick={() => setShowStatusModal(true)}>
            Cambiar Estado
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Items */}
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Productos ({order.items.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-4 p-3 rounded-none bg-subtle">
                    <div className="w-16 h-16 rounded-none overflow-hidden bg-subtle shrink-0">
                      {item.productImage ? (
                        <Image
                          src={item.productImage}
                          alt={item.productName}
                          width={64}
                          height={64}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[--color-muted]">
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.productName}</p>
                      <p className="text-sm text-[--color-muted]">{item.variantInfo}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatCurrency(item.priceUSD, 'USD')}</p>
                      <p className="text-sm text-[--color-muted]">x{item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-6 pt-4 border-t border-[--color-border] space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[--color-muted]">Subtotal</span>
                  <span>{formatCurrency(order.subtotalUSD, 'USD')}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[--color-muted]">Envío</span>
                  <span>{formatCurrency(order.shippingUSD, 'USD')}</span>
                </div>
                <div className="flex justify-between font-bold text-lg pt-2 border-t border-[--color-border]">
                  <span>Total</span>
                  <div className="text-right">
                    <p>{formatCurrency(order.totalUSD, 'USD')}</p>
                    <p className="text-sm font-normal text-[--color-muted]">
                      {formatCurrency(order.totalVES, 'VES')}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[--color-muted] text-right">
                  Tasa: 1 USD = {order.exchangeRateUsed} VES
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Payment Info */}
          {order.payment && (
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Información de Pago</CardTitle>
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    order.payment.status === 'VERIFIED' 
                      ? 'bg-[--color-success] text-[--color-success]' 
                      : order.payment.status === 'REJECTED'
                        ? 'bg-[--color-error] text-[--color-error]'
                        : 'bg-[--color-warning] text-[--color-warning]'
                  }`}>
                    {order.payment.status === 'VERIFIED' ? 'Verificado' : 
                     order.payment.status === 'REJECTED' ? 'Rechazado' : 'Pendiente'}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-[--color-muted]">Método</p>
                    <p className="font-medium">{order.payment.method.replace('_', ' ')}</p>
                  </div>
                  {/* PayPal Transaction ID */}
                  {order.payment.method === 'PAYPAL' && order.payment.referenceNumber && (
                    <div className="col-span-2">
                      <p className="text-sm text-[--color-muted]">ID Transacción PayPal</p>
                      <p className="font-medium font-mono text-sm bg-black/5 px-3 py-2 rounded-none mt-1">{order.payment.referenceNumber}</p>
                    </div>
                  )}
                  {order.payment.cedula && (
                    <div>
                      <p className="text-sm text-[--color-muted]">Cédula</p>
                      <p className="font-medium">{order.payment.cedula}</p>
                    </div>
                  )}
                  {order.payment.bankOrigin && (
                    <div>
                      <p className="text-sm text-[--color-muted]">Banco Origen</p>
                      <p className="font-medium">{order.payment.bankOrigin}</p>
                    </div>
                  )}
                  {order.payment.phoneNumber && (
                    <div>
                      <p className="text-sm text-[--color-muted]">Teléfono</p>
                      <p className="font-medium">{order.payment.phoneNumber}</p>
                    </div>
                  )}
                  {order.payment.referenceNumber && order.payment.method !== 'PAYPAL' && (
                    <div className="col-span-2">
                      <p className="text-sm text-[--color-muted]">Referencia</p>
                      <p className="font-medium font-mono">{order.payment.referenceNumber}</p>
                    </div>
                  )}
                </div>

                {/* Receipt Image — Modal trigger */}
                {order.payment.proofImageUrl && (
                  <div className="mt-4 pt-4 border-t border-[--color-border]">
                    <p className="text-sm text-[--color-muted] mb-2">Comprobante</p>
                    <button
                      onClick={() => setShowReceiptModal(true)}
                      className="inline-flex items-center gap-2 text-[--color-accent] hover:underline font-medium text-sm"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      Ver Comprobante
                    </button>
                  </div>
                )}

                {/* Confirm Payment button (only for PENDING local payments) */}
                {order.payment.status === 'PENDING' && order.payment.method !== 'PAYPAL' && (
                  <div className="mt-4 pt-4 border-t border-[--color-border]">
                    <Button
                      onClick={async () => {
                        setIsUpdating(true)
                        try {
                          const { verifyPayment } = await import('@/actions/order.actions')
                          const result = await verifyPayment({ paymentId: order.payment!.id, action: 'approve' })
                          if (result.success) {
                            toast.success('Pago aprobado correctamente')
                            setOrder(prev => ({
                              ...prev,
                              status: 'APPROVED',
                              payment: prev.payment ? { ...prev.payment, status: 'VERIFIED' } : null,
                            }))
                          } else {
                            toast.error(result.error || 'Error al aprobar')
                          }
                        } catch {
                          toast.error('Error al aprobar el pago')
                        } finally {
                          setIsUpdating(false)
                        }
                      }}
                      disabled={isUpdating}
                      className="w-full bg-[--color-success] hover:bg-[--color-success] text-white"
                    >
                      {isUpdating ? 'Aprobando…' : '✓ Confirmar Pago'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Status History */}
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Historial de Estados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.statusHistory.map((history, index) => (
                  <div key={history.id} className="flex items-start gap-4">
                    <div className={`w-3 h-3 mt-1.5 rounded-full ${index === 0 ? 'bg-[--color-accent]' : 'bg-subtle'}`} />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <OrderStatusBadge status={history.status} />
                        <span className="text-xs text-[--color-muted]">
                          {formatDateTimeVE(history.createdAt)}
                        </span>
                      </div>
                      {history.note && (
                        <p className="text-sm text-[--color-muted] mt-1">{history.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Customer Info */}
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-[--color-muted]">Nombre</p>
                <p className="font-medium">{order.user.name || 'Sin nombre'}</p>
              </div>
              <div>
                <p className="text-sm text-[--color-muted]">Email</p>
                <p className="font-medium">{order.user.email}</p>
              </div>
              {order.user.phone && (
                <div>
                  <p className="text-sm text-[--color-muted]">Teléfono</p>
                  <p className="font-medium">{order.user.phone}</p>
                </div>
              )}
              {order.user.cedula && (
                <div>
                  <p className="text-sm text-[--color-muted]">Cédula</p>
                  <p className="font-medium">{order.user.cedula}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Shipping Address */}
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Dirección de Envío</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 text-sm">
                <p className="font-medium">{order.shippingAddress.fullName || order.shippingAddress.name}</p>
                <p>{order.shippingAddress.address || order.shippingAddress.street}</p>
                <p>{order.shippingAddress.city}, {order.shippingAddress.state}</p>
                {order.shippingAddress.phone && (
                  <p className="text-[--color-muted]">{order.shippingAddress.phone}</p>
                )}
                {order.shippingAddress.reference && (
                  <p className="text-[--color-muted]">Ref: {order.shippingAddress.reference}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          {(order.customerNotes || order.giftMessage) && (
            <Card variant="glass">
              <CardHeader>
                <CardTitle>Notas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {order.customerNotes && (
                  <div>
                    <p className="text-sm text-[--color-muted]">Nota del Cliente</p>
                    <p className="text-sm">{order.customerNotes}</p>
                  </div>
                )}
                {order.isGiftPurchase && order.giftMessage && (
                  <div>
                    <p className="text-sm text-[--color-muted]">🎁 Mensaje de Regalo</p>
                    <p className="text-sm">{order.giftMessage}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Status Change Modal */}
      {showStatusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setShowStatusModal(false)}
        >
          <div
            className="w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Cambiar Estado del Pedido</CardTitle>
                  <button
                    onClick={() => setShowStatusModal(false)}
                    className="p-1 rounded hover:bg-subtle"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Nuevo Estado</label>
                  <div className="grid grid-cols-2 gap-2">
                    {orderStatuses.map((status) => (
                      <button
                        key={status.value}
                        onClick={() => setNewStatus(status.value)}
                        className={`
                          p-2 rounded-none text-sm font-medium transition-all text-left
                          ${newStatus === status.value 
                            ? 'bg-[--color-accent] text-white' 
                            : 'bg-subtle hover:bg-subtle'}
                        `}
                      >
                        {status.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    {newStatus === 'SHIPPED' ? 'Número de Rastreo (Obligatorio)' : 'Nota (opcional)'}
                  </label>
                  <Input
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder={newStatus === 'SHIPPED' ? 'Ej: MRW-123456789' : 'Ej: Pago verificado correctamente'}
                    required={newStatus === 'SHIPPED'}
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <Button
                    variant="secondary"
                    onClick={() => setShowStatusModal(false)}
                    className="flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleUpdateStatus}
                    disabled={isUpdating}
                    className="flex-1"
                  >
                    {isUpdating ? 'Actualizando...' : 'Actualizar Estado'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Premium Receipt Image Modal (Editorial Style) */}
      <AnimatePresence>
        {showReceiptModal && order.payment?.proofImageUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl"
            onClick={() => setShowReceiptModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative max-w-4xl w-full bg-white/5 border border-white/10 rounded-none overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/10 bg-black/40">
                <div>
                  <h3 className="text-white font-serif italic text-xl tracking-tight">Comprobante de Pago</h3>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/50">{order.orderNumber} — {order.payment.method}</p>
                </div>
                <button 
                  onClick={() => setShowReceiptModal(false)} 
                  className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Image Container */}
              <div className="relative aspect-auto max-h-[70vh] w-full overflow-hidden bg-white/5 flex items-center justify-center p-4">
                <Image
                  src={order.payment.proofImageUrl}
                  alt="Comprobante de pago"
                  width={1200}
                  height={1600}
                  className="max-w-full max-h-full object-contain rounded-none shadow-2xl"
                />
              </div>

              {/* Modal Footer */}
              <div className="p-6 bg-black/40 flex justify-end gap-4 border-t border-white/10">
                <a 
                  href={order.payment.proofImageUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[10px] uppercase tracking-[0.2em] text-white/70 hover:text-white transition-colors underline"
                >
                  Abrir en pestaña nueva ↗
                </a>
                <Button 
                  variant="secondary" 
                  size="sm"
                  onClick={() => setShowReceiptModal(false)}
                  className="bg-white/10 hover:bg-white text-white hover:text-black border-none rounded-none px-8"
                >
                  CERRAR
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
