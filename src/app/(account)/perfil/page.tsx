import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { queryOne, query } from '@/lib/db'
import { getUserAddresses } from '@/actions/address.actions'
import { getEnabledShippingStates } from '@/actions/admin.actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { ProfileForm } from '@/components/account/ProfileForm'
import { AddressList } from '@/components/account/AddressList'
import { BankingDetailsForm } from '@/components/account/BankingDetailsForm'

export const metadata = {
  title: 'Mi Perfil | OSIIRIS',
}

export default async function ProfilePage() {
  const session = await auth()
  
  if (!session?.user) {
    redirect('/login?callbackUrl=/perfil')
  }

  // Get addresses
  const addressesResult = await getUserAddresses()
  const addresses = Array.isArray(addressesResult?.data) ? addressesResult.data : []
  const enabledStates = (await getEnabledShippingStates()).map(s => s.state)

  // Get user's current cedula, lastName, phone and banking details
  const [userRow, bankingRow] = await Promise.all([
    queryOne<{
      cedula: string | null
      lastName: string | null
      phone: string | null
    }>('SELECT cedula, "lastName", phone FROM "User" WHERE id = $1', [session.user.id]),
    query<{ lastUserUpdate: Date | null }>(
      'SELECT "lastUserUpdate" FROM "UserBankingDetails" WHERE "userId" = $1',
      [session.user.id]
    ).then((r) => r[0]),
  ])

  const userData = userRow
    ? {
        cedula: userRow.cedula,
        lastName: userRow.lastName,
        phone: userRow.phone,
        bankingDetails: bankingRow ? { lastUserUpdate: bankingRow.lastUserUpdate } : null,
      }
    : null

  // Get enabled payment methods from system settings
  const settings = await queryOne<{
    paymentPagoMovil?: boolean
    paymentTransferencia?: boolean
    paymentZelle?: boolean
    paymentEfectivo?: boolean
  }>(
    `SELECT "paymentPagoMovil","paymentTransferencia","paymentZelle","paymentEfectivo"
     FROM "SystemSettings" WHERE id = 'settings'`
  )

  const enabledPaymentMethods = {
    pagoMovil: settings?.paymentPagoMovil ?? true,
    transferencia: settings?.paymentTransferencia ?? true,
    zelle: settings?.paymentZelle ?? false,
    efectivo: settings?.paymentEfectivo ?? true,
  }

  return (
    <div className="space-y-6 pb-8">
      <h1 className="text-3xl font-bold">Mi Perfil</h1>

      {/* Profile Info */}
      <Card>
        <CardHeader>
          <CardTitle>Información Personal</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm
            user={{
              id: session.user.id!,
              name: session.user.name || '',
              lastName: userData?.lastName || '',
              email: session.user.email || '',
              cedula: userData?.cedula || '',
              phone: userData?.phone || '',
            }}
          />
        </CardContent>
      </Card>

      {/* Addresses */}
      <Card>
        <CardHeader>
          <CardTitle>Mis Direcciones</CardTitle>
        </CardHeader>
        <CardContent>
          <AddressList addresses={addresses} enabledStates={enabledStates} />
        </CardContent>
      </Card>

      {/* Banking Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-[--color-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            Datos Bancarios
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BankingDetailsForm
            userId={session.user.id!}
            // @ts-expect-error - Partial data from query
            currentDetails={userData?.bankingDetails}
            enabledMethods={enabledPaymentMethods}
            cedulaLocked={!!userData?.cedula}
            userCedula={userData?.cedula || null}
            lastUserUpdate={userData?.bankingDetails?.lastUserUpdate || null}
          />
        </CardContent>
      </Card>
    </div>
  )
}
