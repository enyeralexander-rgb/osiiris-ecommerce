import { getDashboardStats } from '@/actions/admin.actions'
import { DashboardCharts } from '@/components/admin/DashboardCharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { triggerCleanupIfNeeded } from '@/lib/inventory'
import Link from 'next/link'

// Force dynamic rendering - this page requires authentication
export const dynamic = 'force-dynamic'

type ChangeType = 'positive' | 'warning' | 'negative' | 'neutral'

interface KPI {
  title: string
  value: string
  change?: string
  subtitle?: string
  changeType: ChangeType
  icon: React.ReactNode
}

export default async function AdminDashboard() {
  // Auto-cleanup throttled: máx una vez cada 30 min por instancia (fire-and-forget)
  triggerCleanupIfNeeded()

  const { data: stats } = await getDashboardStats('7d')

  return (
    <div className="space-y-6">
      {/* Charts & Dynamic KPI Cards */}
      {stats && (
        <DashboardCharts initialData={stats} />
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card variant="glass">
          <CardHeader>
            <CardTitle>Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Link
              href="/admin/products/new"
              className="flex items-center gap-3 p-4 rounded-none bg-[--color-accent]/10 hover:bg-[--color-accent]/20 transition-colors"
            >
              <svg className="w-5 h-5 text-[--color-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-medium">Nuevo Producto</span>
            </Link>
            <Link
              href="/admin/orders?status=VERIFYING"
              className="flex items-center gap-3 p-4 rounded-none bg-[--color-warning]/10 hover:bg-[--color-warning]/20 transition-colors"
            >
              <svg className="w-5 h-5 text-[--color-warning]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span className="font-medium">Verificar Pagos</span>
            </Link>
            <Link
              href="/admin/campaigns/new"
              className="flex items-center gap-3 p-4 rounded-none bg-[--color-success]/10 hover:bg-[--color-success]/20 transition-colors"
            >
              <svg className="w-5 h-5 text-[--color-success]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              <span className="font-medium">Nueva Campaña</span>
            </Link>
            <Link
              href="/admin/settings"
              className="flex items-center gap-3 p-4 rounded-none bg-subtle hover:bg-subtle transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              <span className="font-medium">Tasa del Dólar</span>
            </Link>
          </CardContent>
        </Card>

        {/* Recent Activity Placeholder */}
        <Card variant="glass">
          <CardHeader>
            <CardTitle>Actividad Reciente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-sm text-[--color-muted]">
                <div className="w-2 h-2 rounded-full bg-[--color-success]" />
                <span>Sistema inicializado correctamente</span>
              </div>
              <p className="text-sm text-[--color-muted]">
                La actividad de pedidos y pagos aparecerá aquí.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
