// TypeScript types para OSIIRIS (sin Prisma)
// Tipos mínimos para compatibilidad con el esquema SQL

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'VERIFYING'
  | 'APPROVED'
  | 'PACKING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

export type PaymentMethod = 'PAGO_MOVIL' | 'ZELLE' | 'TRANSFERENCIA' | 'EFECTIVO' | 'PAYPAL' | 'ZINLI'

export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'

export type Role = 'ADMIN' | 'STAFF' | 'USER'
