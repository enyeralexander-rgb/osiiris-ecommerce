import { notFound } from 'next/navigation'
import { getOrderById } from '@/actions/order.actions'
import { OrderDetailManager } from './OrderDetailManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function OrderDetailPage({ params }: PageProps) {
  const { id } = await params

  const result = await getOrderById(id)
  const order = result.data

  if (!order || !order.user) {
    notFound()
  }

  // Serialize for client component
  const serializedOrder = {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotalUSD: Number(order.subtotalUSD),
    shippingUSD: Number(order.shippingUSD),
    totalUSD: Number(order.totalUSD),
    totalVES: Number(order.totalVES),
    exchangeRateUsed: Number(order.exchangeRateUsed),
    shippingAddress: order.shippingAddress as Record<string, string>,
    isGiftPurchase: order.isGiftPurchase,
    giftMessage: order.giftMessage,
    customerNotes: order.customerNotes,
    adminNotes: order.adminNotes,
    createdAt: order.createdAt.toISOString(),
    user: order.user,
    items: order.items.map(item => ({
      id: item.id,
      quantity: item.quantity,
      priceUSD: Number(item.priceUSD),
      productName: item.productName,
      variantInfo: item.variantInfo,
      productImage: item.variant.product.mainImage,
    })),
    payment: order.payment ? {
      id: order.payment.id,
      method: order.payment.method,
      status: order.payment.status,
      cedula: order.payment.cedula,
      bankOrigin: order.payment.bankOrigin,
      phoneNumber: order.payment.phoneNumber,
      referenceNumber: order.payment.referenceNumber,
      proofImageUrl: order.payment.proofImageUrl,
      amountPaid: order.payment.amountPaid ? Number(order.payment.amountPaid) : null,
      verifiedAt: order.payment.verifiedAt?.toISOString(),
      rejectionReason: order.payment.rejectionReason,
    } : null,
    statusHistory: order.statusHistory.map(h => ({
      id: h.id,
      status: h.status,
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
  }

  return <OrderDetailManager order={serializedOrder} />
}
