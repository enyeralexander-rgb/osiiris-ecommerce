import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { getOrderById } from '@/actions/order.actions'
import { Button, Card, CardContent } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'

interface SuccessPageProps {
  params: Promise<{ id: string }>
}

export const metadata = {
  title: '¡Pedido Confirmado! | OSIIRIS',
}

export default async function CheckoutSuccessPage({ params }: SuccessPageProps) {
  const { id } = await params
  const session = await auth()
  
  if (!session?.user) {
    redirect('/login')
  }

  const result = await getOrderById(id)
  
  if (!result.success || !result.data) {
    notFound()
  }

  const order = result.data

  // Verify ownership
  if (order.userId !== session.user.id) {
    notFound()
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Card className="text-center">
        <CardContent className="py-12">
          {/* Success Icon */}
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[--color-success]/20 flex items-center justify-center">
            <svg className="w-10 h-10 text-[--color-success]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 className="text-3xl font-bold mb-2">¡Gracias por tu compra!</h1>
          <p className="text-[--color-muted] mb-6">
            Hemos recibido tu pedido y estamos verificando tu comprobante de pago.
          </p>

          {/* Order Info */}
          <div className="glass-panel rounded-none p-6 text-left mb-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[--color-muted]">Número de Pedido</span>
              <span className="font-mono font-bold">{order.orderNumber}</span>
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[--color-muted]">Total</span>
              <span className="font-bold">{formatCurrency(Number(order.totalUSD), 'USD')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[--color-muted]">Estado</span>
              <span className="px-3 py-1 text-sm font-medium rounded-full bg-[--color-warning]/20 text-[--color-warning]">
                {order.status === 'PENDING_PAYMENT' ? 'Esperando Pago' : 'Verificando'}
              </span>
            </div>
          </div>

          {/* Next Steps */}
          <div className="text-left mb-8 p-4 rounded-none bg-[--color-accent]/10 border border-[--color-accent]/20">
            <h3 className="font-semibold mb-2">¿Qué sigue?</h3>
            <ol className="text-sm text-[--color-muted] space-y-1 list-decimal list-inside">
              <li>Revisaremos tu comprobante de pago</li>
              <li>Te notificaremos cuando tu pago sea aprobado</li>
              <li>Prepararemos y enviaremos tu pedido</li>
              <li>Recibirás un mensaje cuando esté en camino</li>
            </ol>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/pedidos">
              <Button>Ver Mis Pedidos</Button>
            </Link>
            <Link href="/catalogo">
              <Button variant="ghost">Seguir Comprando</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
