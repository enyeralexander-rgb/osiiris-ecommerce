'use client'

type OrderStatus = 
  | 'PENDING_PAYMENT'
  | 'VERIFYING'
  | 'APPROVED'
  | 'PACKING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

interface OrderTimelineProps {
  status: OrderStatus | string
}

const steps = [
  { status: 'PENDING_PAYMENT', label: 'Pago Pendiente', description: 'Esperando comprobante' },
  { status: 'VERIFYING', label: 'Verificando', description: 'Revisando tu pago' },
  { status: 'APPROVED', label: 'Aprobado', description: 'Pago confirmado' },
  { status: 'PACKING', label: 'Empaquetando', description: 'Preparando tu pedido' },
  { status: 'SHIPPED', label: 'Enviado', description: 'En camino' },
  { status: 'DELIVERED', label: 'Entregado', description: '¡Disfruta tu compra!' },
]

const statusOrder: Record<string, number> = {
  PENDING_PAYMENT: 0,
  VERIFYING: 1,
  APPROVED: 2,
  PACKING: 3,
  SHIPPED: 4,
  DELIVERED: 5,
  CANCELLED: -1,
}

// SVG check icon para pasos completados
const CheckIcon = () => (
  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
)

export function OrderTimeline({ status }: OrderTimelineProps) {
  const currentIndex = statusOrder[status] ?? -1

  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-3 border-2 border-[--color-error] flex items-center justify-center">
            <svg className="w-6 h-6 text-[--color-error]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <p className="font-medium text-[--color-error]">Pedido Cancelado</p>
          <p className="text-sm text-[--color-muted] mt-1">
            Este pedido ha sido cancelado
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative">
      {steps.map((step, index) => {
        const isCompleted = index < currentIndex
        const isCurrent = index === currentIndex
        const isPending = index > currentIndex

        return (
          <div key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
            {/* Connector Line — negro si completado, gris si pendiente */}
            {index < steps.length - 1 && (
              <div
                className={`
                  absolute left-[15px] top-8 w-0.5 h-full -translate-x-1/2
                  ${isCompleted ? 'bg-black' : 'bg-black/10'}
                `}
              />
            )}

            {/* ── T2: Círculo brutalista con check SVG en completados ── */}
            <div
              className={`
                relative z-10 w-8 h-8 flex items-center justify-center flex-shrink-0
                border-2 transition-all
                ${isCompleted ? 'bg-black border-black' : ''}
                ${isCurrent ? 'bg-black border-black' : ''}
                ${isPending ? 'bg-white border-black/20' : ''}
              `}
            >
              {isCompleted ? (
                <CheckIcon />
              ) : isCurrent ? (
                // Punto blanco pulsante para el estado actual
                <div className="w-2 h-2 bg-white animate-pulse" />
              ) : (
                <div className="w-2 h-2 bg-black/20" />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 pt-1">
              <p
                className={`
                  font-medium text-sm
                  ${isCompleted ? 'text-black' : ''}
                  ${isCurrent ? 'text-black' : ''}
                  ${isPending ? 'text-[--color-muted]' : ''}
                `}
              >
                {step.label}
              </p>
              <p className="text-xs text-[--color-muted] mt-0.5">{step.description}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
