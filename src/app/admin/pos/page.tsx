import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { queryOne } from '@/lib/db'
import { POSTerminal } from '@/components/admin/POSTerminal'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Punto de Venta | OSIIRIS Admin',
  description: 'Sistema POS OSIIRIS — Venta física y gestión de turno de caja',
}

export const dynamic = 'force-dynamic'

export default async function POSPage() {
  // ── Verificar autenticación y rol CASHIER/ADMIN ──
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const role = session.user.role
  if (role !== 'ADMIN' && role !== 'CASHIER' && role !== 'STAFF') {
    redirect('/admin')
  }

  // ── Obtener tasa de cambio y métodos desde SystemSettings ──
  const settings = await queryOne<{ 
    exchangeRateUSD: string | null;
    paymentPagoMovil: boolean;
    paymentTransferencia: boolean;
    paymentZelle: boolean;
    paymentPaypal: boolean;
    paymentEfectivo: boolean;
  }>(
    `SELECT "exchangeRateUSD", "paymentPagoMovil", "paymentTransferencia", "paymentZelle", "paymentPaypal", "paymentEfectivo" FROM "SystemSettings" WHERE id = 'settings' LIMIT 1`,
    []
  )
  const exchangeRate = Number(settings?.exchangeRateUSD ?? 40)
  
  const enabledMethods: string[] = []
  if (settings?.paymentEfectivo ?? true) enabledMethods.push('Efectivo')
  if (settings?.paymentPagoMovil ?? true) enabledMethods.push('PagoMovil')
  if (settings?.paymentTransferencia ?? true) enabledMethods.push('Transferencia')
  if (settings?.paymentZelle ?? false) enabledMethods.push('Zelle')
  if (settings?.paymentPaypal ?? false) enabledMethods.push('Paypal')
  
  if (enabledMethods.length === 0) enabledMethods.push('Efectivo')

  return (
    <div className="h-screen overflow-hidden bg-white">
      <POSTerminal exchangeRate={exchangeRate} enabledMethods={enabledMethods} />
    </div>
  )
}
