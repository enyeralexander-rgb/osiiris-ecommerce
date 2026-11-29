'use client'

type OrderStatus = 
  | 'PENDING_PAYMENT'
  | 'VERIFYING'
  | 'APPROVED'
  | 'PACKING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

interface OrderStatusBadgeProps {
  status: OrderStatus | string
  size?: 'sm' | 'md' | 'lg'
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  PENDING_PAYMENT: {
    label: 'Pendiente de Pago',
    color: 'text-[--color-warning]',
    bgColor: 'bg-[--color-warning]/20',
  },
  VERIFYING: {
    label: 'Verificando',
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/20',
  },
  APPROVED: {
    label: 'Aprobado',
    color: 'text-black',
    bgColor: 'bg-black text-white/20',
  },
  PACKING: {
    label: 'Empaquetando',
    color: 'text-black',
    bgColor: 'bg-black text-white/20',
  },
  SHIPPED: {
    label: 'Enviado',
    color: 'text-[--color-success]',
    bgColor: 'bg-[--color-success]/20',
  },
  DELIVERED: {
    label: 'Entregado',
    color: 'text-[--color-success]',
    bgColor: 'bg-[--color-success]/20',
  },
  CANCELLED: {
    label: 'Cancelado',
    color: 'text-[--color-error]',
    bgColor: 'bg-[--color-error]/20',
  },
}

export function OrderStatusBadge({ status, size = 'md' }: OrderStatusBadgeProps) {
  const config = statusConfig[status] || {
    label: status,
    color: 'text-gray-500',
    bgColor: 'bg-gray-500/20',
  }

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-sm',
    lg: 'px-4 py-2 text-base',
  }

  return (
    <span
      className={`
        inline-flex items-center rounded-full font-medium
        ${config.color} ${config.bgColor} ${sizeClasses[size]}
      `}
    >
      {config.label}
    </span>
  )
}
