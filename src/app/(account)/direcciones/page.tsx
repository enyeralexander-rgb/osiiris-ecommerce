import { auth } from '@/lib/auth'
import { getUserAddresses } from '@/actions/address.actions'
import { getEnabledShippingStates } from '@/actions/admin.actions'
import { AddressList } from '@/components/account/AddressList'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'

export const metadata = {
  title: 'Mis Direcciones | OSIIRIS',
  description: 'Gestiona tus direcciones de envío',
}

export default async function DireccionesPage() {
  const session = await auth()
  
  if (!session?.user?.id) {
    return null
  }

  const addressesResult = await getUserAddresses()
  const addresses = addressesResult.data || []
  const enabledStates = (await getEnabledShippingStates()).map(s => s.state)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mis Direcciones</h1>
        <p className="text-[--color-muted]">
          Gestiona tus direcciones de envío guardadas
        </p>
      </div>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>Direcciones Guardadas</CardTitle>
        </CardHeader>
        <CardContent>
          <AddressList addresses={addresses} enabledStates={enabledStates} />
        </CardContent>
      </Card>
    </div>
  )
}
