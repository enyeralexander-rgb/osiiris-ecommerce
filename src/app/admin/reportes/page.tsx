'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, Button, Input } from '@/components/ui'
import { generateSalesReport, generateCampaignReport, generateLedgerReport } from '@/actions/reports.actions'
import type { LedgerEntry } from '@/actions/reports.actions'
import { formatCurrency } from '@/lib/currency'
import { toast } from 'sonner'
import { CashClosureModule } from '@/components/admin/CashClosureModule'
import { generateGenericReportPDF } from '@/lib/pdf-generator'

type ReportType = 'sales' | 'campaigns' | 'ledger'

export default function ReportesPage() {
  const [reportType, setReportType] = useState<ReportType>('sales')
  const [isGenerating, setIsGenerating] = useState(false)
  const [startDate, setStartDate] = useState(
    new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split('T')[0]
  )
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reportData, setReportData] = useState<any>(null)

  const handleGenerate = async () => {
    setIsGenerating(true)
    setReportData(null)

    try {
      if (reportType === 'sales') {
        const result = await generateSalesReport(
          new Date(startDate),
          new Date(endDate + 'T23:59:59')
        )
        if (result.success) {
          setReportData(result.data)
          toast.success('Reporte generado')
        } else {
          toast.error(result.error || 'Error al generar')
        }
      } else if (reportType === 'ledger') {
        const result = await generateLedgerReport(
          new Date(startDate),
          new Date(endDate + 'T23:59:59')
        )
        if (result.success) {
          setReportData(result.data)
          toast.success('Libro Mayor generado')
        } else {
          toast.error(result.error || 'Error al generar')
        }
      } else {
        const result = await generateCampaignReport()
        if (result.success) {
          setReportData(result.data)
          toast.success('Reporte generado')
        } else {
          toast.error(result.error || 'Error al generar')
        }
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Error al generar el reporte')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadPDF = () => {
    if (!reportData) return

    if (reportType === 'ledger') {
      const { summary, entries } = reportData
      const rows = (entries as LedgerEntry[]).map((e) => [
        e.date, e.type, e.reference, e.customer,
        e.paymentMethod, `$${e.totalUSD.toFixed(2)}`,
        `${e.totalVES.toFixed(2)} Bs.`, e.status,
      ])
      generateGenericReportPDF({
        title: 'Libro Mayor — Transacciones Unificadas',
        subtitle: `Desde: ${startDate} Hasta: ${endDate} | Web + POS`,
        summary: [
          { label: 'Ventas Web', value: `$${summary.totalWebUSD.toFixed(2)} (${summary.webCount} pedidos)` },
          { label: 'Ventas POS', value: `$${summary.totalPosUSD.toFixed(2)} (${summary.posCount} ventas)` },
          { label: 'Total USD', value: `$${summary.totalUSD.toFixed(2)}` },
          { label: 'Total VES', value: `${summary.totalVES.toFixed(2)} Bs.` },
        ],
        table: {
          head: ['Fecha', 'Canal', 'Referencia', 'Cliente', 'Método', 'USD', 'VES', 'Estado'],
          body: rows,
        }
      })
      return
    }

    if (reportType === 'sales') {
      const { summary, orders } = reportData
      const rows = orders.map((o: any) => [
        o.orderNumber, o.date, o.customer, o.email, o.status,
        `$${o.totalUSD.toFixed(2)}`, `${o.totalVES.toFixed(2)} Bs.`,
        o.paymentMethod, o.items
      ])
      generateGenericReportPDF({
        title: 'Reporte de Ventas Online',
        subtitle: `Desde: ${startDate} Hasta: ${endDate}`,
        summary: [
          { label: 'Total Pedidos', value: summary.totalOrders.toString() },
          { label: 'Ingresos USD', value: `$${summary.totalRevenueUSD.toFixed(2)}` },
          { label: 'Ingresos VES', value: `${summary.totalRevenueVES.toFixed(2)} Bs.` },
          { label: 'Promedio USD', value: `$${summary.averageOrderUSD.toFixed(2)}` },
        ],
        table: {
          head: ['Pedido', 'Fecha', 'Cliente', 'Email', 'Estado', 'USD', 'VES', 'Método', 'Productos'],
          body: rows,
        }
      })
    } else {
      const { totals, campaigns } = reportData
      const rows = campaigns.map((c: any) => [
        c.name, c.slug, c.clicks.toString(), c.registrations.toString(),
        c.purchases.toString(), `$${c.revenueUSD.toFixed(2)}`,
        `${c.conversionRate.toFixed(2)}%`
      ])
      generateGenericReportPDF({
        title: 'Reporte de Campañas',
        subtitle: `Generado: ${new Date().toLocaleString('es-VE')}`,
        summary: [
          { label: 'Total Clicks', value: totals.totalClicks.toString() },
          { label: 'Registros', value: totals.totalRegistrations.toString() },
          { label: 'Compras', value: totals.totalPurchases.toString() },
          { label: 'Ingresos Totales', value: `$${totals.totalRevenue.toFixed(2)}` },
        ],
        table: {
          head: ['Campaña', 'Slug', 'Clicks', 'Registros', 'Compras', 'Ingresos USD', 'Conversión'],
          body: rows,
        }
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reportes</h1>
          <p className="text-[--color-muted]">
            Genera y exporta reportes de ventas y campañas
          </p>
        </div>
      </div>

      {/* Configuración */}
      <Card variant="glass">
        <CardHeader>
          <CardTitle>Configuración del Reporte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Tipo de reporte */}
          <div>
            <label className="block text-xs uppercase tracking-widest font-bold mb-3 text-black/50">Tipo de Reporte</label>
            <div className="flex border border-black">
              {([
                { key: 'sales',     label: 'Ventas Online' },
                { key: 'ledger',    label: 'Libro Mayor (Web+POS)' },
                { key: 'campaigns', label: 'Campañas' },
              ] as { key: ReportType; label: string }[]).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => { setReportType(key); setReportData(null) }}
                  className={`px-4 py-2 text-xs uppercase tracking-widest transition-colors border-r border-black last:border-r-0 ${
                    reportType === key
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-black/5'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Fechas (solo para ventas) */}
          {reportType === 'sales' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Fecha Inicio</label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Fecha Fin</label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <Button onClick={handleGenerate} isLoading={isGenerating}>
            Generar Reporte
          </Button>
        </CardContent>
      </Card>

      {/* Resultados */}
      {reportData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Resumen */}
          <Card variant="glass" className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Resumen</CardTitle>
                <Button variant="glass" onClick={downloadPDF}>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Descargar PDF
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {reportType === 'ledger' ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'Ventas Web', value: formatCurrency(reportData.summary.totalWebUSD), sub: `${reportData.summary.webCount} pedidos` },
                    { label: 'Ventas POS', value: formatCurrency(reportData.summary.totalPosUSD), sub: `${reportData.summary.posCount} ventas` },
                    { label: 'Total USD', value: formatCurrency(reportData.summary.totalUSD), accent: true },
                    { label: 'Total VES', value: formatCurrency(reportData.summary.totalVES, 'VES'), sub: `Tasa: Bs.${reportData.summary.exchangeRate}/USD` },
                  ].map(({ label, value, sub, accent }) => (
                    <div key={label} className={`p-4 border border-black ${accent ? 'bg-black text-white' : 'bg-white'}`}>
                      <p className={`text-[10px] uppercase tracking-widest mb-1 ${accent ? 'text-white/50' : 'text-black/40'}`}>{label}</p>
                      <p className="text-xl font-bold font-mono">{value}</p>
                      {sub && <p className={`text-xs mt-0.5 ${accent ? 'text-white/40' : 'text-black/30'}`}>{sub}</p>}
                    </div>
                  ))}
                </div>
              ) : reportType === 'sales' ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Total Pedidos</p>
                    <p className="text-2xl font-bold">{reportData.summary.totalOrders}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Ingresos USD</p>
                    <p className="text-2xl font-bold">{formatCurrency(reportData.summary.totalRevenueUSD)}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Ingresos VES</p>
                    <p className="text-2xl font-bold">{formatCurrency(reportData.summary.totalRevenueVES, 'VES')}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Promedio USD</p>
                    <p className="text-2xl font-bold">{formatCurrency(reportData.summary.averageOrderUSD)}</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Total Clicks</p>
                    <p className="text-2xl font-bold">{reportData.totals.totalClicks}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Registros</p>
                    <p className="text-2xl font-bold">{reportData.totals.totalRegistrations}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Compras</p>
                    <p className="text-2xl font-bold">{reportData.totals.totalPurchases}</p>
                  </div>
                  <div className="glass-panel p-4 rounded-none">
                    <p className="text-sm text-[--color-muted]">Ingresos</p>
                    <p className="text-2xl font-bold">{formatCurrency(reportData.totals.totalRevenueUSD)}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tabla de datos */}
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Datos Detallados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                {reportType === 'ledger' ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b-2 border-black bg-black text-white">
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Fecha</th>
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Canal</th>
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Referencia</th>
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Cliente</th>
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Método</th>
                        <th className="text-right py-2 px-3 text-[10px] uppercase tracking-widest">USD</th>
                        <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(reportData.entries as LedgerEntry[]).map((entry, i) => (
                        <tr key={i} className={`border-b border-black/10 ${entry.type === 'POS' ? 'bg-black/[0.02]' : ''}`}>
                          <td className="py-2 px-3 text-xs whitespace-nowrap">{entry.date}</td>
                          <td className="py-2 px-3">
                            <span className={`text-[10px] px-2 py-0.5 uppercase tracking-widest font-bold ${entry.type === 'WEB' ? 'bg-black text-white' : 'border border-black text-black'}`}>
                              {entry.type}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-xs">{entry.reference}</td>
                          <td className="py-2 px-3 text-xs max-w-[120px] truncate">{entry.customer}</td>
                          <td className="py-2 px-3 text-xs">{entry.paymentMethod}</td>
                          <td className="py-2 px-3 text-right font-bold text-xs">{formatCurrency(entry.totalUSD)}</td>
                          <td className="py-2 px-3 text-xs">{entry.status}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-black bg-black/5">
                        <td colSpan={5} className="py-2 px-3 text-xs font-black uppercase tracking-widest">
                          TOTAL ({(reportData.entries as LedgerEntry[]).length} transacciones)
                        </td>
                        <td className="py-2 px-3 text-right font-black text-sm">
                          {formatCurrency(reportData.summary.totalUSD)}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                ) : reportType === 'sales' ? (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[--color-border]">
                        <th className="text-left py-3 px-4 font-medium">Pedido</th>
                        <th className="text-left py-3 px-4 font-medium">Fecha</th>
                        <th className="text-left py-3 px-4 font-medium">Cliente</th>
                        <th className="text-left py-3 px-4 font-medium">Estado</th>
                        <th className="text-right py-3 px-4 font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.orders.slice(0, 20).map((order: {
                        orderNumber: string
                        date: string
                        customer: string
                        status: string
                        totalUSD: number
                      }) => (
                        <tr key={order.orderNumber} className="border-b border-[--color-border]">
                          <td className="py-3 px-4 font-mono text-sm">{order.orderNumber}</td>
                          <td className="py-3 px-4">{order.date}</td>
                          <td className="py-3 px-4">{order.customer}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-1 rounded-full text-xs bg-subtle">
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold">
                            {formatCurrency(order.totalUSD)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[--color-border]">
                        <th className="text-left py-3 px-4 font-medium">Campaña</th>
                        <th className="text-center py-3 px-4 font-medium">Clicks</th>
                        <th className="text-center py-3 px-4 font-medium">Registros</th>
                        <th className="text-center py-3 px-4 font-medium">Compras</th>
                        <th className="text-center py-3 px-4 font-medium">Conversión</th>
                        <th className="text-right py-3 px-4 font-medium">Ingresos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.campaigns.map((campaign: {
                        name: string
                        slug: string
                        clicks: number
                        registrations: number
                        purchases: number
                        conversionRate: number
                        revenueUSD: number
                      }) => (
                        <tr key={campaign.slug} className="border-b border-[--color-border]">
                          <td className="py-3 px-4">
                            <div>
                              <p className="font-medium">{campaign.name}</p>
                              <p className="text-xs text-[--color-muted]">/c/{campaign.slug}</p>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">{campaign.clicks}</td>
                          <td className="py-3 px-4 text-center">{campaign.registrations}</td>
                          <td className="py-3 px-4 text-center">{campaign.purchases}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={campaign.conversionRate > 5 ? 'text-[--color-success]' : 'text-[--color-muted]'}>
                              {campaign.conversionRate.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold">
                            {formatCurrency(campaign.revenueUSD)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {reportType === 'sales' && reportData.orders.length > 20 && (
                <p className="text-sm text-[--color-muted] mt-4 text-center">
                  Mostrando 20 de {reportData.orders.length} registros. Descarga el CSV para ver todos.
                </p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* ── T2: Módulo de Reportes Cruzados y Cierre Z ── */}
      <div className="border-t-2 border-black pt-8">
        <CashClosureModule />
      </div>

    </div>
  )
}
