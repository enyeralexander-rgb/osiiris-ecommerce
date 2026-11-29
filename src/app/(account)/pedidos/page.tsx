import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { getUserOrders } from '@/actions/order.actions'
import { Card, CardContent } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { OrderStatusBadge } from '@/components/account/OrderStatusBadge'
import { formatDateVE } from '@/lib/date'

export const metadata = {
  title: 'Mis Pedidos | OSIIRIS',
}

export default async function OrdersPage() {
  const session = await auth()
  
  if (!session?.user) {
    redirect('/login?callbackUrl=/pedidos')
  }

  const result = await getUserOrders()
  
  type OrderSummary = {
    id: string
    orderNumber: string
    status: string
    createdAt: Date
    totalUSD: { toString: () => string }
    totalVES: { toString: () => string }
    itemCount: number
  }
  
  const orders = (result.data || []) as unknown as OrderSummary[]

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-8">Mis Pedidos</h1>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-subtle flex items-center justify-center">
              <svg className="w-8 h-8 text-[--color-muted]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold mb-2">No tienes pedidos</h3>
            <p className="text-[--color-muted] mb-6">
              Aún no has realizado ninguna compra
            </p>
            <Link
              href="/catalogo"
              className="inline-flex items-center justify-center px-6 py-3 bg-[--color-accent] text-white rounded-none font-medium hover:opacity-90 transition-opacity"
            >
              Explorar Catálogo
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link key={order.id} href={`/pedidos/${order.id}`}>
              <Card className="hover:border-[--color-accent]/50 transition-colors cursor-pointer">
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    {/* Order Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-mono font-bold">{order.orderNumber}</span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-sm text-[--color-muted]">
                        {formatDateVE(order.createdAt, {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </p>
                      <p className="text-sm text-[--color-muted]">
                        {order.itemCount} {order.itemCount === 1 ? 'artículo' : 'artículos'}
                      </p>
                    </div>

                    {/* Total */}
                    <div className="text-right">
                      <p className="text-lg font-bold">
                        {formatCurrency(Number(order.totalUSD), 'USD')}
                      </p>
                      <p className="text-sm text-[--color-muted]">
                        {formatCurrency(Number(order.totalVES), 'VES')}
                      </p>
                    </div>

                    {/* Arrow */}
                    <svg className="w-5 h-5 text-[--color-muted] hidden sm:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
