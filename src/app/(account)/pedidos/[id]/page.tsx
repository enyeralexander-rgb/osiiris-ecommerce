import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { auth } from '@/lib/auth'
import { getOrderById } from '@/actions/order.actions'
import { query } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { OrderStatusBadge } from '@/components/account/OrderStatusBadge'
import { OrderTimeline } from '@/components/account/OrderTimeline'
import { formatDateTimeVE } from '@/lib/date'

interface OrderDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: OrderDetailPageProps) {
  const { id } = await params
  return {
    title: `Pedido ${id.slice(0, 8)}... | OSIIRIS`,
  }
}

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params
  const session = await auth()

  if (!session?.user) {
    redirect('/login?callbackUrl=/pedidos')
  }

  // Fetch en paralelo: orden + whatsappNumber (SSOT desde SystemSettings)
  const [result, settingsRows] = await Promise.all([
    getOrderById(id),
    query<{ whatsappNumber: string | null }>(
      `SELECT "whatsappNumber" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
      []
    ),
  ])

  const whatsappNumber = settingsRows[0]?.whatsappNumber ?? null

  if (!result.success || !result.data) {
    notFound()
  }

  // Type assertion for order with relations
  // ── T1: Campos mapeados desde getOrderById (priceUSD→unitPriceUSD, product_image→productImage) ──
  type OrderItem = {
    id: string
    productName: string
    productImage: string | null      // columna mainImage del JOIN con Product
    variantInfo: string              // formato: 'Color / Talla'
    quantity: number
    unitPriceUSD: number             // ya convertido a number en el Server Action
  }
  
  type Payment = {
    method: string
    referenceNumber: string | null
    status: 'PENDING' | 'VERIFIED' | 'REJECTED'
  }
  
  const order = result.data as unknown as {
    id: string
    userId: string
    orderNumber: string
    status: string
    createdAt: Date
    totalUSD: { toString: () => string }
    totalVES: { toString: () => string }
    subtotalUSD: { toString: () => string }
    shippingUSD: { toString: () => string }
    shippingAddress: {
      fullName: string
      phone: string
      state: string
      city: string
      address: string
      reference?: string
    }
    items: OrderItem[]
    payment?: Payment
  }

  // Verify ownership (unless admin)
  if (order.userId !== session.user.id && session.user.role !== 'ADMIN') {
    notFound()
  }

  const shippingAddress = order.shippingAddress

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <Link
            href="/pedidos"
            className="inline-flex items-center gap-1 text-[--color-muted] hover:text-[--color-foreground] mb-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Volver a mis pedidos
          </Link>
          <h1 className="text-3xl font-bold">Pedido {order.orderNumber}</h1>
          <p className="text-[--color-muted]">
            {formatDateTimeVE(order.createdAt, {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <OrderStatusBadge status={order.status} size="lg" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Estado del Pedido</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTimeline status={order.status} />
            </CardContent>
          </Card>

          {/* Products */}
          <Card>
            <CardHeader>
              <CardTitle>Productos</CardTitle>
            </CardHeader>
            <CardContent>
               <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex gap-4">
                    <div className="relative w-20 h-24 overflow-hidden bg-subtle shrink-0">
                      <Image
                        src={item.productImage || '/placeholder-product.jpg'}
                        alt={item.productName}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-sm text-[--color-muted]">
                        {item.variantInfo}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm">
                          {item.quantity} x {formatCurrency(item.unitPriceUSD, 'USD')}
                        </span>
                        <span className="font-medium">
                          {formatCurrency(item.unitPriceUSD * item.quantity, 'USD')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[--color-muted]">Subtotal</span>
                <span>{formatCurrency(Number(order.subtotalUSD), 'USD')}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[--color-muted]">Envío</span>
                <span>{formatCurrency(Number(order.shippingUSD), 'USD')}</span>
              </div>
              <div className="flex justify-between font-bold text-lg pt-3 border-t border-[--color-border]">
                <span>Total</span>
                <div className="text-right">
                  <p>{formatCurrency(Number(order.totalUSD), 'USD')}</p>
                  <p className="text-sm font-normal text-[--color-muted]">
                    {formatCurrency(Number(order.totalVES), 'VES')}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Shipping Address */}
          <Card>
            <CardHeader>
              <CardTitle>Dirección de Envío</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">{shippingAddress.fullName}</p>
              <p className="text-sm text-[--color-muted]">{shippingAddress.phone}</p>
              <p className="text-sm text-[--color-muted] mt-2">
                {shippingAddress.address}
              </p>
              <p className="text-sm text-[--color-muted]">
                {shippingAddress.city}, {shippingAddress.state}
              </p>
              {shippingAddress.reference && (
                <p className="text-sm text-[--color-muted] mt-2">
                  Ref: {shippingAddress.reference}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Payment Info */}
          {order.payment && (
            <Card>
              <CardHeader>
                <CardTitle>Información de Pago</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[--color-muted]">Método</span>
                    <span>{order.payment.method.replace('_', ' ')}</span>
                  </div>
                  {order.payment.referenceNumber && (
                    <div className="flex justify-between">
                      <span className="text-[--color-muted]">Referencia</span>
                      <span className="font-mono">{order.payment.referenceNumber}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[--color-muted]">Estado</span>
                    <span className={
                      order.payment.status === 'VERIFIED' 
                        ? 'text-[--color-success]' 
                        : order.payment.status === 'REJECTED'
                        ? 'text-[--color-error]'
                        : 'text-[--color-warning]'
                    }>
                      {order.payment.status === 'VERIFIED' && 'Verificado'}
                      {order.payment.status === 'PENDING' && 'Pendiente'}
                      {order.payment.status === 'REJECTED' && 'Rechazado'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Help — WhatsApp SSOT desde SystemSettings */}
          {whatsappNumber && (
            <Card>
              <CardContent className="py-4">
                <p className="text-sm text-center text-[--color-muted] mb-3">
                  ¿Tienes preguntas sobre tu pedido?
                </p>
                <a
                  href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola, tengo una consulta sobre mi pedido ${order.orderNumber}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Button variant="secondary" className="w-full">
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    Contactar por WhatsApp
                  </Button>
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
