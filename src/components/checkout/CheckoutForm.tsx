'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import NextImage from 'next/image'
import { useCartItems, useCartActions } from '@/stores/cart.store'
import { Button, Input, Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { AddressModal } from '@/components/checkout/AddressModal'
import { createOrder } from '@/actions/order.actions'
import { capturePayPalOrder, createPayPalOrder, uploadPaymentReceipt, submitManualPaymentInstructions } from '@/actions/payment.actions'
import { toast } from 'sonner'
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js'

interface Address {
  id: string
  label: string
  fullName: string
  phone: string
  state: string
  city: string
  address: string
  reference: string | null
  isDefault: boolean
}

interface BankInfoType {
  PAGO_MOVIL: { phone: string; bank: string; cedula: string }
  TRANSFERENCIA: { bank: string; account: string; holder: string; cedula: string }
  ZELLE: { email: string; holder: string }
}

interface UserBankingDetails {
  pagoMovilPhone: string | null
  pagoMovilBank: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountType: string | null
  zelleEmail: string | null
  zelleHolder: string | null
}

interface CheckoutFormProps {
  addresses: Address[]
  exchangeRate: number
  shippingCostUSD: number
  freeShippingMin: number
  userId: string
  userName: string
  enabledPaymentMethods: string[]
  bankInfo: BankInfoType | null
  enabledShippingStates?: string[]
  userBankingDetails: UserBankingDetails | null
  userCedula: string | null
}

type PaymentMethod = 'PAGO_MOVIL' | 'ZELLE' | 'TRANSFERENCIA' | 'EFECTIVO' | 'PAYPAL' | 'ZINLI'

const PAYMENT_ICONS: Record<PaymentMethod, string> = {
  PAYPAL: '💳',
  ZINLI: '💵',
  PAGO_MOVIL: '📱',
  TRANSFERENCIA: '🏦',
  ZELLE: '💲',
  EFECTIVO: '💰',
}

const allPaymentMethods: { id: PaymentMethod; name: string; description: string }[] = [
  { id: 'PAYPAL', name: 'PayPal', description: 'Tarjetas / Saldo PayPal' },
  { id: 'ZINLI', name: 'Zinli', description: 'Dólares Digitales' },
  { id: 'PAGO_MOVIL', name: 'Pago Móvil', description: 'Bolívares (VES)' },
  { id: 'TRANSFERENCIA', name: 'Transferencia', description: 'Bancaria tradicional' },
  { id: 'ZELLE', name: 'Zelle', description: 'USD directo' },
  { id: 'EFECTIVO', name: 'Efectivo', description: 'Pago al recibir' },
]

// Panel reutilizable para métodos manuales sin comprobante (Zelle, Transferencia)
function ManualMethodPanel({
  title,
  dataRows,
  onCopy,
  onConfirm,
  isSubmitting,
}: {
  title: string
  dataRows: { label: string; value: string }[]
  onCopy: (text: string, label: string) => void
  onConfirm: () => void
  isSubmitting: boolean
}) {
  return (
    <div className="space-y-6">
      <div className="bg-black/5 p-4 border border-black/10">
        <p className="text-[10px] font-bold uppercase tracking-widest text-black/50 mb-4 border-b border-black/10 pb-2">
          {title}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-0">
          {dataRows.map((row, i) => (
            <button
              key={row.label}
              onClick={() => onCopy(row.value, row.label)}
              className={`flex flex-col text-left hover:bg-black/10 p-3 transition-colors ${
                i > 0 ? 'border-t sm:border-t-0 sm:border-l border-black/5' : ''
              }`}
            >
              <span className="text-[10px] uppercase text-gray-500 mb-1">{row.label}</span>
              <span className="font-medium text-sm">{row.value}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="bg-black/5 p-4 border border-black/10 text-xs text-black/60">
        Realiza el pago con los datos de arriba y haz clic en confirmar. Recibirás las instrucciones en tu correo electrónico.
      </div>
      <button
        onClick={onConfirm}
        disabled={isSubmitting}
        className="w-full bg-black text-white py-5 uppercase font-black tracking-widest text-xs hover:bg-neutral-900 transition-none disabled:opacity-50"
      >
        {isSubmitting ? 'PROCESANDO…' : 'CONFIRMAR PEDIDO Y RECIBIR INSTRUCCIONES'}
      </button>
    </div>
  )
}

export function CheckoutForm({
  addresses,
  exchangeRate,
  shippingCostUSD,
  freeShippingMin,
  enabledPaymentMethods,
  bankInfo,
  enabledShippingStates,
  userCedula,
  userBankingDetails,
}: CheckoutFormProps) {
  const router = useRouter()
  const items = useCartItems()
  const { clearCart } = useCartActions()
  const [step, setStep] = useState(1)

  const paymentMethods = allPaymentMethods.filter(m =>
    enabledPaymentMethods.includes(m.id)
  )

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    addresses.find((a) => a.isDefault)?.id || addresses[0]?.id || ''
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    null // inicia sin selección para forzar elección consciente del usuario
  )

  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [localAddresses, setLocalAddresses] = useState(addresses)

  // Step 4 state
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [referenceNumber, setReferenceNumber] = useState('')
  const [phoneNumber, setPhoneNumber] = useState(userBankingDetails?.pagoMovilPhone || '')
  const [bankOrigin, setBankOrigin] = useState(userBankingDetails?.pagoMovilBank || '')

  const extractCedulaNumber = (c: string | null) => c ? c.replace(/^[VEJ]-?/i, '') : ''
  const [cedulaType, setCedulaType] = useState<'V' | 'E' | 'J'>('V')
  const [cedulaNumber, setCedulaNumber] = useState(extractCedulaNumber(userCedula))

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Validadores
  const handleCedulaNumberChange = (value: string) => setCedulaNumber(value.replace(/[^0-9]/g, ''))
  const handleReferenceChange = (value: string) => setReferenceNumber(value.replace(/[^0-9]/g, ''))
  const cedula = cedulaNumber ? `${cedulaType}-${cedulaNumber}` : ''

  // Totals
  const subtotalUSD = items.reduce((acc, item) => acc + item.priceUSD * item.quantity, 0)
  const isFreeShipping = subtotalUSD >= freeShippingMin
  const shippingUSD = isFreeShipping ? 0 : shippingCostUSD
  const totalUSD = subtotalUSD + shippingUSD
  const subtotal = subtotalUSD * exchangeRate
  const shipping = shippingUSD * exchangeRate
  const total = totalUSD * exchangeRate

  // Redirect if cart is empty
  useEffect(() => {
    if (items.length === 0 && !createdOrderId) {
      router.push('/catalogo')
    }
  }, [items.length, router, createdOrderId])

  // Auto-skip Step 1 si el usuario tiene exactamente 1 dirección guardada
  useEffect(() => {
    if (addresses.length === 1) {
      setSelectedAddressId(addresses[0].id)
      setStep(2)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddressCreated = (newAddress: Address) => {
    setLocalAddresses([...localAddresses, newAddress])
    setSelectedAddressId(newAddress.id)
  }

  const nextStep = () => {
    if (step === 1 && !selectedAddressId) {
      toast.error('Selecciona una dirección de envío')
      return
    }
    if (step === 2) {
      if (!paymentMethod) {
        toast.error('Selecciona un método de pago')
        return
      }
      if (items.length === 0) {
        toast.error('El carrito está vacío')
        return
      }
    }
    setStep(step + 1)
    window.scrollTo(0, 0)
  }

  const prevStep = () => {
    setStep(step - 1)
    if (step === 3) setCreatedOrderId(null)
    window.scrollTo(0, 0)
  }

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copiado`, {
      style: { background: '#000', color: '#fff', borderRadius: '0' },
    })
  }

  const ensureOrderCreated = async (): Promise<string> => {
    if (createdOrderId) return createdOrderId
    const orderItems = items.map((item) => ({ variantId: item.variantId, quantity: item.quantity }))
    const selectedAddr = localAddresses.find((a) => a.id === selectedAddressId)
    if (!selectedAddr) throw new Error('Dirección no encontrada')
    const orderResult = await createOrder({
      items: orderItems,
      shippingAddress: {
        fullName: selectedAddr.fullName,
        phone: selectedAddr.phone,
        state: selectedAddr.state,
        city: selectedAddr.city,
        address: selectedAddr.address,
        reference: selectedAddr.reference || undefined,
      },
      isGiftPurchase: false,
    })
    if (!orderResult.success) throw new Error(orderResult.error || 'Error al crear el pedido')
    const newOrderId = orderResult.data!.orderId
    setCreatedOrderId(newOrderId)
    return newOrderId
  }

  // Upload receipt (Pago Móvil / Transferencia / etc.)
  const handleUploadReceipt = async () => {
    if (!referenceNumber.trim() || !proofFile) {
      return toast.error('Falta la referencia y el comprobante de pago')
    }
    if (paymentMethod === 'PAGO_MOVIL' && (!phoneNumber.trim() || !bankOrigin || !cedulaNumber)) {
      return toast.error('Completa todos los datos del Pago Móvil')
    }

    setIsSubmitting(true)
    try {
      if (!paymentMethod) {
        toast.error('Selecciona un método de pago')
        setIsSubmitting(false)
        return
      }

      // ─── 1. Crear la Orden Just-in-Time ───
      const currentOrderId = await ensureOrderCreated()

      // ─── 2. Subir el Comprobante ───
      const formData = new FormData()
      formData.append('receipt', proofFile)
      formData.append('method', paymentMethod)
      formData.append('cedula', cedula)
      formData.append('phoneNumber', phoneNumber)
      formData.append('bankOrigin', bankOrigin)
      formData.append('referenceNumber', referenceNumber)

      const res = await uploadPaymentReceipt(formData, currentOrderId)
      if (res.success) {
        clearCart()
        toast.success('Pago enviado a validación')
        router.push(`/checkout/success/${currentOrderId}`)
      } else {
        toast.error(res.error || 'Error enviando comprobante')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error procesando el pago')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmManualOrder = async () => {
    if (!paymentMethod || ['PAYPAL', 'PAGO_MOVIL', 'ZINLI'].includes(paymentMethod)) return
    setIsSubmitting(true)
    try {
      const currentOrderId = await ensureOrderCreated()
      const res = await submitManualPaymentInstructions(
        currentOrderId,
        paymentMethod as 'ZELLE' | 'TRANSFERENCIA' | 'EFECTIVO'
      )
      if (res.success) {
        clearCart()
        toast.success('Pedido confirmado — instrucciones enviadas a tu correo')
        router.push(`/checkout/success/${currentOrderId}`)
      } else {
        toast.error(res.error || 'Error al confirmar el pedido')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error procesando el pedido')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (items.length === 0 && !createdOrderId) return null

  return (
    <PayPalScriptProvider
      options={{
        clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || 'test',
        currency: 'USD',
        intent: 'capture',
      }}
      deferLoading={false}
    >
      <div className="space-y-8">
        {/* Fast Fashion Stepper — CSS only, no motion */}
        <div className="mb-10">
          <div className="flex justify-between items-center text-[10px] uppercase tracking-widest font-bold px-1">
            <span className={step >= 1 ? 'text-black' : 'text-black/30'}>01 Envío</span>
            <span className={step >= 2 ? 'text-black' : 'text-black/30'}>02 Pago</span>
            <span className={step >= 3 ? 'text-black' : 'text-black/30'}>03 Pago</span>
          </div>
          <div className="relative w-full h-[2px] bg-black/10 mt-3">
            <div
              className="absolute top-0 left-0 h-full bg-black transition-none"
              style={{ width: step === 1 ? '15%' : step === 2 ? '55%' : '100%' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: Shipping Address */}
              {step === 1 && (
                <div>
                  <Card>
                    <CardHeader>
                      <CardTitle>Dirección de Envío</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {localAddresses.length === 0 ? (
                        <div className="text-center py-8">
                          <p className="text-[--color-muted] mb-4">No tienes direcciones guardadas</p>
                          <Button onClick={() => setIsAddressModalOpen(true)}>Agregar Dirección</Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {localAddresses.map((address) => (
                            <label
                              key={address.id}
                              className={`block p-4 border-2 cursor-pointer transition-all ${
                                selectedAddressId === address.id
                                  ? 'border-black bg-black/5'
                                  : 'border-gray-200 hover:border-black/50'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <input
                                  type="radio"
                                  name="address"
                                  value={address.id}
                                  checked={selectedAddressId === address.id}
                                  onChange={() => setSelectedAddressId(address.id)}
                                  className="mt-1"
                                />
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{address.label}</span>
                                    {address.isDefault && (
                                      <span className="text-[10px] px-2 py-0.5 bg-black/10 text-black rounded-full tracking-wider font-bold uppercase">
                                        Principal
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm text-[--color-muted] mt-1">
                                    {address.fullName} • {address.phone}
                                  </p>
                                  <p className="text-sm text-[--color-muted]">
                                    {address.address}, {address.city}, {address.state}
                                  </p>
                                </div>
                              </div>
                            </label>
                          ))}
                          <Button
                            variant="ghost"
                            onClick={() => setIsAddressModalOpen(true)}
                            className="w-full"
                          >
                            + Agregar Nueva Dirección
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Step 2: Payment Method */}
              {step === 2 && (
                <div>
                  <Card className="overflow-hidden">
                    <CardHeader className="bg-black text-white px-6">
                      <CardTitle className="uppercase tracking-widest text-xs font-bold">Método de Pago</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-2">
                      {paymentMethods.map((method) => (
                        <label
                          key={method.id}
                          className={`flex items-center gap-4 p-4 cursor-pointer transition-none border ${
                            paymentMethod === method.id
                              ? 'border-2 border-black bg-black/5'
                              : 'border border-black/20 hover:border-black/40 bg-white'
                          }`}
                        >
                          <span className="text-lg w-7 text-center shrink-0">{PAYMENT_ICONS[method.id]}</span>
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method.id}
                            checked={paymentMethod === method.id}
                            onChange={() => setPaymentMethod(method.id)}
                            className="sr-only"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-[10px] font-bold tracking-widest uppercase block">{method.name}</span>
                            <span className="text-[9px] text-black/40 tracking-wide uppercase">{method.description}</span>
                            {method.id === 'PAYPAL' && (
                              <div className="flex items-center gap-1 mt-1.5">
                                {/* Visa */}
                                <svg width="30" height="19" viewBox="0 0 30 19" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Visa">
                                  <rect width="30" height="19" fill="white" stroke="#D1D5DB" strokeWidth="1"/>
                                  <text x="15" y="13" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontStyle="italic" fontSize="9" fill="#1A1F71" letterSpacing="0.5">VISA</text>
                                </svg>
                                {/* Mastercard */}
                                <svg width="30" height="19" viewBox="0 0 30 19" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Mastercard">
                                  <rect width="30" height="19" fill="white" stroke="#D1D5DB" strokeWidth="1"/>
                                  <circle cx="12" cy="9.5" r="5.5" fill="#EB001B"/>
                                  <circle cx="18" cy="9.5" r="5.5" fill="#F79E1B"/>
                                  <path d="M15 5.2a5.5 5.5 0 0 1 0 8.6 5.5 5.5 0 0 1 0-8.6z" fill="#FF5F00"/>
                                </svg>
                                {/* American Express */}
                                <svg width="30" height="19" viewBox="0 0 30 19" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="American Express">
                                  <rect width="30" height="19" fill="#2E77BC"/>
                                  <text x="15" y="12.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="7" fill="white" letterSpacing="0.8">AMEX</text>
                                </svg>
                                {/* Discover */}
                                <svg width="30" height="19" viewBox="0 0 30 19" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Discover">
                                  <rect width="30" height="19" fill="white" stroke="#D1D5DB" strokeWidth="1"/>
                                  <circle cx="19" cy="9.5" r="5.5" fill="#F76F20"/>
                                  <text x="8" y="12.5" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="5.5" fill="#231F20" letterSpacing="0.2">DISC</text>
                                </svg>
                              </div>
                            )}
                          </div>
                          {/* Active indicator — square */}
                          <div className={`w-3 h-3 shrink-0 border ${
                            paymentMethod === method.id ? 'bg-black border-black' : 'border-black/20'
                          }`} />
                        </label>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Step 3: Payment Instructions */}
              {step === 3 && (
                <div>
                  <Card className="overflow-hidden border-2 border-black/10">
                    <CardHeader className="bg-black text-white px-6">
                      <CardTitle className="uppercase tracking-widest text-sm font-light">
                        Instrucciones de Pago
                      </CardTitle>
                    </CardHeader>
                     <CardContent className="pt-6 space-y-2">
                       {/* ─── PayPal SDK v6 (Editorial) ─── */}
                       {paymentMethod === 'PAYPAL' && (
                         <div className="space-y-0">
                           <div
                             className="bg-[#fafafa] border border-black/10 flex flex-col items-center justify-center p-10 gap-4"
                           >
                             <p className="text-[10px] uppercase tracking-[0.3em] text-black/40 pb-4 border-b border-black/5 w-full text-center">
                               Pago seguro procesado por PayPal. El total se cobrará en USD.
                             </p>
                             {/* min-h prevents collapse while SDK loads */}
                             <div className="w-full min-h-[45px] flex justify-center">
                               {!isSubmitting ? (
                                 <PayPalButtons
                                   style={{ shape: 'rect', color: 'black', layout: 'vertical', label: 'pay' }}
                                   forceReRender={[createdOrderId]}
                                   createOrder={async () => {
                                     setIsSubmitting(true)
                                     try {
                                       const currentId = await ensureOrderCreated()
                                       const res = await createPayPalOrder(currentId)
                                       return res.orderId
                                     } catch (error) {
                                       toast.error(error instanceof Error ? error.message : 'Error al iniciar PayPal')
                                       setIsSubmitting(false)
                                       throw error
                                     }
                                   }}
                                   onApprove={async (data) => {
                                     setIsSubmitting(true)
                                     if (!createdOrderId) return
                                     const capture = await capturePayPalOrder(data.orderID, createdOrderId)
                                     if (capture.success) {
                                       toast.success('¡Pago confirmado vía PayPal!')
                                       clearCart()
                                       router.push(`/checkout/success/${createdOrderId}`)
                                     } else {
                                       toast.error(capture.error || 'Error al capturar el pago')
                                       setIsSubmitting(false)
                                     }
                                   }}
                                   onCancel={() => {
                                     toast.error('Pago cancelado. La orden sigue activa.')
                                   }}
                                   onError={(err: any) => {
                                     console.error('PayPal Component Error:', err)
                                     toast.error('Error en el proceso de PayPal. Intenta de nuevo.')
                                   }}
                                 />
                               ) : (
                                 <div className="flex flex-col items-center gap-3 py-4">
                                   <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                                   <p className="text-[10px] uppercase tracking-[0.2em] text-black/40">Procesando tu pago…</p>
                                 </div>
                               )}
                             </div>
                           </div>
                         </div>
                       )}

                      {/* ─── Pago Móvil ─── */}
                      {paymentMethod === 'PAGO_MOVIL' && (
                        <div className="space-y-6">
                          {/* Datos de la tienda (Click-to-Copy) */}
                          <div className="bg-black/5 p-4 border border-black/10">
                            <p className="text-xs font-bold uppercase tracking-widest text-black/50 mb-4 border-b border-black/10 pb-2">
                              Datos de Destino — Click para copiar
                            </p>
                            {bankInfo?.PAGO_MOVIL && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-0">
                                <button
                                  onClick={() => handleCopy(bankInfo.PAGO_MOVIL.bank, 'Banco')}
                                  className="flex flex-col text-left hover:bg-black/10 p-3 transition-colors"
                                >
                                  <span className="text-[10px] uppercase text-gray-500 mb-1">Banco</span>
                                  <span className="font-medium text-sm">{bankInfo.PAGO_MOVIL.bank}</span>
                                </button>
                                <button
                                  onClick={() => handleCopy(bankInfo.PAGO_MOVIL.phone, 'Teléfono')}
                                  className="flex flex-col text-left hover:bg-black/10 p-3 transition-colors sm:border-l sm:border-t-0 border-t border-black/5"
                                >
                                  <span className="text-[10px] uppercase text-gray-500 mb-1">Teléfono</span>
                                  <span className="font-medium text-sm">{bankInfo.PAGO_MOVIL.phone}</span>
                                </button>
                                <button
                                  onClick={() => handleCopy(bankInfo.PAGO_MOVIL.cedula, 'RIF/Cédula')}
                                  className="flex flex-col text-left hover:bg-black/10 p-3 transition-colors sm:border-l sm:border-t-0 border-t border-black/5"
                                >
                                  <span className="text-[10px] uppercase text-gray-500 mb-1">RIF / Cédula</span>
                                  <span className="font-medium text-sm">{bankInfo.PAGO_MOVIL.cedula}</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Formulario del cliente */}
                          <div className="space-y-4 pt-4 border-t border-black/10">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div>
                                <label className="block text-xs uppercase tracking-wider text-black/50 mb-2 font-medium">
                                  Cédula Titular
                                </label>
                                <div className="flex gap-2">
                                  <select
                                    value={cedulaType}
                                    onChange={(e) => setCedulaType(e.target.value as 'V' | 'E' | 'J')}
                                    className="w-16 px-2 py-3 bg-black/5 text-sm uppercase outline-none"
                                  >
                                    <option value="V">V</option>
                                    <option value="E">E</option>
                                    <option value="J">J</option>
                                  </select>
                                  <Input
                                    value={cedulaNumber}
                                    onChange={(e) => handleCedulaNumberChange(e.target.value)}
                                    placeholder="12345678"
                                    className="flex-1 bg-black/5 border-none rounded-none focus-visible:ring-1 focus-visible:ring-black"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-xs uppercase tracking-wider text-black/50 mb-2 font-medium">
                                  Teléfono Emisor
                                </label>
                                <Input
                                  value={phoneNumber}
                                  onChange={(e) => setPhoneNumber(e.target.value)}
                                  placeholder="04141234567"
                                  className="bg-black/5 border-none rounded-none focus-visible:ring-1 focus-visible:ring-black"
                                />
                              </div>
                              <div>
                                <label className="block text-xs uppercase tracking-wider text-black/50 mb-2 font-medium">
                                  Banco Emisor
                                </label>
                                <select
                                  value={bankOrigin}
                                  onChange={(e) => setBankOrigin(e.target.value)}
                                  className="w-full px-4 py-3 bg-black/5 text-sm outline-none"
                                >
                                  <option value="">Selecciona</option>
                                  <option value="Banesco">Banesco</option>
                                  <option value="Banco de Venezuela">BDV</option>
                                  <option value="Mercantil">Mercantil</option>
                                  <option value="Provincial">Provincial</option>
                                  <option value="BNC">BNC</option>
                                  <option value="Otro">Otro</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs uppercase tracking-wider text-black/50 mb-2 font-medium">
                                Referencia Bancaria
                              </label>
                              <Input
                                value={referenceNumber}
                                onChange={(e) => handleReferenceChange(e.target.value)}
                                placeholder="12345678"
                                className="bg-black/5 border-none rounded-none focus-visible:ring-1 focus-visible:ring-black"
                              />
                            </div>

                            {/* Upload Comprobante (Alta Costura style) */}
                            <div className="pt-2">
                              <input
                                type="file"
                                accept="image/*"
                                ref={fileInputRef}
                                className="hidden"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files.length > 0) {
                                    setProofFile(e.target.files[0])
                                  }
                                }}
                              />
                              <Button
                                variant="secondary"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full h-16 bg-black text-white hover:bg-black/90 hover:text-white border-0 font-light tracking-wide rounded-none uppercase text-xs"
                              >
                                {proofFile
                                  ? `✓ ${proofFile.name}`
                                  : '+ SELECCIONAR CAPTURA DE PANTALLA'}
                              </Button>
                            </div>

                            <Button
                              onClick={handleUploadReceipt}
                              disabled={isSubmitting}
                              className="w-full bg-[#111] text-white hover:bg-[#222] py-7 rounded-none uppercase tracking-widest text-xs mt-6 transition-all active:scale-[0.98]"
                            >
                              {isSubmitting ? 'VALIDANDO COMPROBANTE…' : 'VERIFICAR PAGO Y FINALIZAR'}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* ─── Zinli (Manual — igual que Pago Móvil) ─── */}
                      {paymentMethod === 'ZINLI' && (
                        <div className="space-y-6">
                          <div className="bg-black/5 p-4 border border-black/10">
                            <p className="text-xs font-bold uppercase tracking-widest text-black/50 mb-4 border-b border-black/10 pb-2">
                              Enviar Zinli a — Click para copiar
                            </p>
                            {bankInfo?.ZELLE && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-0">
                                <button onClick={() => handleCopy(bankInfo.ZELLE.email, 'Email')} className="flex flex-col text-left hover:bg-black/10 p-3 transition-colors">
                                  <span className="text-[10px] uppercase text-gray-500 mb-1">Email / Zinli ID</span>
                                  <span className="font-medium text-sm">{bankInfo.ZELLE.email}</span>
                                </button>
                                <button onClick={() => handleCopy(bankInfo.ZELLE.holder, 'Titular')} className="flex flex-col text-left hover:bg-black/10 p-3 transition-colors sm:border-l border-t sm:border-t-0 border-black/5">
                                  <span className="text-[10px] uppercase text-gray-500 mb-1">Titular</span>
                                  <span className="font-medium text-sm">{bankInfo.ZELLE.holder}</span>
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="space-y-4 pt-4 border-t border-black/10">
                            <div>
                              <label className="block text-xs uppercase tracking-wider text-black/50 mb-2 font-medium">Referencia / ID Transacción</label>
                              <Input value={referenceNumber} onChange={(e) => handleReferenceChange(e.target.value)} placeholder="Ej: 123456" className="bg-black/5 border-none rounded-none focus-visible:ring-1 focus-visible:ring-black" />
                            </div>
                            <div className="pt-2">
                              <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={(e) => { if (e.target.files?.[0]) setProofFile(e.target.files[0]) }} />
                              <Button variant="secondary" onClick={() => fileInputRef.current?.click()} className="w-full h-16 bg-black text-white hover:bg-black/90 hover:text-white border-0 font-light tracking-wide rounded-none uppercase text-xs">
                                {proofFile ? `✓ ${proofFile.name}` : '+ SELECCIONAR CAPTURA'}
                              </Button>
                            </div>
                            <Button onClick={handleUploadReceipt} disabled={isSubmitting} className="w-full bg-[#111] text-white hover:bg-[#222] py-7 rounded-none uppercase tracking-widest text-xs mt-6 transition-all active:scale-[0.98]">
                              {isSubmitting ? 'VALIDANDO…' : 'VERIFICAR PAGO Y FINALIZAR'}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* ─── Zelle ─── */}
                      {paymentMethod === 'ZELLE' && bankInfo?.ZELLE && (
                        <ManualMethodPanel
                          title="Enviar Zelle a — Click para copiar"
                          dataRows={[
                            { label: 'Email / Zelle ID', value: bankInfo.ZELLE.email },
                            { label: 'Titular', value: bankInfo.ZELLE.holder },
                          ]}
                          onCopy={handleCopy}
                          onConfirm={handleConfirmManualOrder}
                          isSubmitting={isSubmitting}
                        />
                      )}

                      {/* ─── Transferencia ─── */}
                      {paymentMethod === 'TRANSFERENCIA' && bankInfo?.TRANSFERENCIA && (
                        <ManualMethodPanel
                          title="Transferir a — Click para copiar"
                          dataRows={[
                            { label: 'Banco', value: bankInfo.TRANSFERENCIA.bank },
                            { label: 'N° Cuenta', value: bankInfo.TRANSFERENCIA.account },
                            { label: 'Titular', value: bankInfo.TRANSFERENCIA.holder },
                            { label: 'RIF / Cédula', value: bankInfo.TRANSFERENCIA.cedula },
                          ]}
                          onCopy={handleCopy}
                          onConfirm={handleConfirmManualOrder}
                          isSubmitting={isSubmitting}
                        />
                      )}

                      {/* ─── Efectivo ─── */}
                      {paymentMethod === 'EFECTIVO' && (
                        <div className="space-y-6">
                          <div className="bg-black/5 p-6 border border-black/10 text-center">
                            <p className="text-[10px] uppercase tracking-widest text-black/40 mb-2">Pago al recibir</p>
                            <p className="text-sm text-black/70">
                              Nuestro equipo de entregas coordinará el pago contigo al momento de la entrega. Recibirás instrucciones por correo.
                            </p>
                          </div>
                          <button
                            onClick={handleConfirmManualOrder}
                            disabled={isSubmitting}
                            className="w-full bg-black text-white py-5 uppercase font-black tracking-widest text-xs hover:bg-neutral-900 transition-none disabled:opacity-50"
                          >
                            {isSubmitting ? 'PROCESANDO…' : 'CONFIRMAR PEDIDO Y RECIBIR INSTRUCCIONES'}
                          </button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            
            {/* Navigation buttons */}
            <div className="flex justify-between pt-4">
              {step > 1 && step <= 3 ? (
                <Button
                  variant="secondary"
                  onClick={prevStep}
                  className="rounded-none px-8 font-medium border-black hover:bg-black/5 uppercase tracking-widest text-xs"
                >
                  VOLVER
                </Button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <Button
                  onClick={nextStep}
                  className="bg-black hover:bg-neutral-900 text-white uppercase tracking-widest font-bold text-xs px-10 py-4 transition-none"
                >
                  CONTINUAR
                </Button>
              ) : null}
            </div>
          </div>


          {/* Right Column - Order Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-28">
              <div className="bg-[#F9F9F9] border-2 border-black">
                <div className="px-6 py-4 border-b border-black">
                  <p className="text-[9px] uppercase tracking-widest font-bold text-black/40">Resumen</p>
                  <h3 className="text-sm font-black uppercase tracking-tight mt-0.5">Tu Pedido</h3>
                </div>
                <div className="px-6 py-4 space-y-3 max-h-[35vh] overflow-y-auto">
                  {items.map((item) => (
                    <div key={item.variantId} className="flex gap-3 items-start">
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-tight truncate">{item.productName}</p>
                        <p className="text-[9px] text-black/40 uppercase tracking-widest">{item.variantInfo} ×{item.quantity}</p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[10px] font-bold">
                        {formatCurrency(item.priceUSD * exchangeRate, 'VES')}
                        <br />
                        <span className="text-[9px] text-black/30">${item.priceUSD.toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-6 py-4 border-t border-black/10 space-y-2">
                  <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-black/50">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatCurrency(subtotal, 'VES')}</span>
                  </div>
                  <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-black/50">
                    <span>Envío</span>
                    <span className="font-mono">{isFreeShipping ? 'Gratis' : formatCurrency(shipping, 'VES')}</span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-black font-black text-sm tracking-widest uppercase">
                    <span>Total</span>
                    <span className="font-mono">{formatCurrency(total, 'VES')}</span>
                  </div>
                  <div className="flex justify-between text-[9px] text-black/30 uppercase tracking-widest">
                    <span>Equivalente</span>
                    <span className="font-mono">{formatCurrency(totalUSD, 'USD')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Address Modal */}
          <AddressModal
            isOpen={isAddressModalOpen}
            onClose={() => setIsAddressModalOpen(false)}
            onSuccess={handleAddressCreated}
            enabledStates={enabledShippingStates}
          />
        </div>
      </div>
    </PayPalScriptProvider>
  )
}
