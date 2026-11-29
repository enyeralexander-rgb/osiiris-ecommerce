import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { query } from '@/lib/db'
import { getUserAddresses } from '@/actions/address.actions'
import { getPublicStoreConfig } from '@/actions/admin.actions'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'

export const metadata = {
  title: 'Checkout | OSIIRIS',
  description: 'Finaliza tu compra',
}

export default async function CheckoutPage() {
  const session = await auth()
  
  if (!session?.user) {
    redirect('/login?callbackUrl=/checkout')
  }

  // Block admins from checkout
  if (session.user.role === 'ADMIN' || session.user.role === 'STAFF') {
    redirect('/')
  }

  const [addressesResult, storeConfigResult] = await Promise.all([
    getUserAddresses(),
    getPublicStoreConfig(),
  ])

  const addresses = addressesResult.data || []
  const storeConfig = storeConfigResult.data

  // Fetch user cedula and banking details
  type BankingRow = {
    pagoMovilPhone: string | null
    pagoMovilBank: string | null
    bankName: string | null
    bankAccountNumber: string | null
    bankAccountType: string | null
    zelleEmail: string | null
    zelleHolder: string | null
  }
  const [userRow, bankingRow] = await Promise.all([
    query<{ cedula: string | null }>(
      'SELECT cedula FROM "User" WHERE id = $1',
      [session.user.id]
    ).then((r) => r[0]),
    query<BankingRow>(
      `SELECT "pagoMovilPhone","pagoMovilBank","bankName","bankAccountNumber",
              "bankAccountType","zelleEmail","zelleHolder"
       FROM "UserBankingDetails" WHERE "userId" = $1`,
      [session.user.id]
    ).then((r) => r[0]),
  ])

  const userBankingDetails: {
    pagoMovilPhone: string | null
    pagoMovilBank: string | null
    bankName: string | null
    bankAccountNumber: string | null
    bankAccountType: string | null
    zelleEmail: string | null
    zelleHolder: string | null
  } | null = bankingRow ? bankingRow : null
  const userCedula = userRow?.cedula || null

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-8">Checkout</h1>
      <CheckoutForm
        addresses={addresses}
        exchangeRate={storeConfig?.exchangeRate || 40}
        shippingCostUSD={storeConfig?.shippingCostUSD || 5}
        freeShippingMin={storeConfig?.freeShippingMinUSD || 100}
        userId={session.user.id!}
        userName={session.user.name || 'Cliente'}
        enabledPaymentMethods={storeConfig?.enabledPaymentMethods || ['PAGO_MOVIL']}
        bankInfo={storeConfig?.bankInfo || null}
        enabledShippingStates={storeConfig?.enabledShippingStates}
        userBankingDetails={userBankingDetails}
        userCedula={userCedula}
      />
    </div>
  )
}
