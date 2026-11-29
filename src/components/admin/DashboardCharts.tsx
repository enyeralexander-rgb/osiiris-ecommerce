'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, BarChart, Bar, AreaChart, Area,
} from 'recharts'

// ── Tipos ─────────────────────────────────────────────────────────────────────

type Period = 'today' | '7d' | '30d'

interface WeeklySales  { day: string; ventas: number; pedidos: number }
interface OrderStatus  { name: string; value: number; color: string }
interface TopProduct   { name: string; ventas: number; ingresos: number }
interface MonthlySales { mes: string; ingresos: number; pedidos: number }

interface DashboardData {
  totalOrders: number
  ordersThisMonth: number
  ordersLastMonth: number
  orderGrowth: string
  pendingOrders: number
  totalUsers: number
  totalProducts: number
  lowStockVariants: number
  revenueThisMonth: number
  weeklySales: WeeklySales[]
  orderStatus: OrderStatus[]
  topProducts: TopProduct[]
  monthlySales: MonthlySales[]
}

interface DashboardChartsProps {
  /** Datos iniciales del SSR (para el período default '7d') */
  initialData: DashboardData
  period?: string
}

// ── Datos vacíos por defecto ──────────────────────────────────────────────────

const emptyWeeklySales: WeeklySales[] = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d => ({
  day: d, ventas: 0, pedidos: 0,
}))

// ── Colores adaptativos (funcionan en modo claro Y oscuro) ────────────────────
const GRID_COLOR  = 'rgba(128,128,128,0.15)'
const AXIS_COLOR  = 'rgba(128,128,128,0.7)'
const TOOLTIP_BG  = 'rgba(255,255,255,0.97)'
const TOOLTIP_BR  = '1px solid rgba(0,0,0,0.12)'

// ── Componente KPI Card brutalista ────────────────────────────────────────────

function KPICard({
  label, value, sub, accent = false,
}: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`border border-black p-4 min-w-0 ${accent ? 'bg-black text-white' : 'bg-white'}`}>
      <p className={`text-[10px] uppercase tracking-widest mb-1 ${accent ? 'text-white/50' : 'text-black/40'}`}>
        {label}
      </p>
      <p className={`text-2xl font-bold font-mono tracking-tight truncate ${accent ? 'text-white' : 'text-black'}`}>
        {value}
      </p>
      {sub && (
        <p className={`text-xs mt-0.5 truncate ${accent ? 'text-white/50' : 'text-black/40'}`}>
          {sub}
        </p>
      )}
    </div>
  )
}

// ── Filtro de período brutalista ──────────────────────────────────────────────

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Hoy' },
  { key: '7d',    label: '7 días' },
  { key: '30d',   label: '30 días' },
]

// ── Componente principal ──────────────────────────────────────────────────────

export function DashboardCharts({ initialData }: DashboardChartsProps) {
  const [period, setPeriod] = useState<Period>('7d')
  const [data, setData] = useState<DashboardData>(initialData)
  const [loading, setLoading] = useState(false)

  const fetchData = useCallback(async (p: Period) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/dashboard-stats?period=${p}`, { cache: 'no-store' })
      if (!res.ok) return
      const json = await res.json() as { success: boolean; data: DashboardData }
      if (json.success && json.data) setData(json.data)
    } catch {
      // Mantener datos anteriores si falla
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Evitar re-fetch del periodo inicial en el primer render
    // Pero permitirlo si el periodo cambia (incluyendo volver a '7d')
    const isInitialMount = data === initialData && period === '7d'
    if (!isInitialMount) {
      fetchData(period)
    }
  }, [period, fetchData]) // Eliminamos el check de period !== '7d'

  const salesData = data.weeklySales?.length ? data.weeklySales : emptyWeeklySales
  const statusData = data.orderStatus?.filter(o => o.value > 0) ?? []
  const topProds = data.topProducts?.slice(0, 5) ?? []
  const monthly = data.monthlySales ?? []

  const periodLabel = PERIODS.find(p => p.key === period)?.label ?? '7 días'

  return (
    <div className={`space-y-6 transition-opacity duration-300 ${loading ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>

      {/* ── Filtro de período ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-widest">Estadísticas del Dashboard</h2>
          <p className="text-xs text-black/40 mt-0.5">
            Período: {periodLabel}
            {loading && <span className="ml-2 animate-pulse">— Actualizando...</span>}
          </p>
        </div>
        <div className="flex border border-black">
          {PERIODS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              className={`px-4 py-2 text-xs uppercase tracking-widest transition-colors border-r border-black last:border-r-0 ${
                period === key
                  ? 'bg-black text-white'
                  : 'bg-white text-black hover:bg-black/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard
          label="Ingresos del Período"
          value={`$${data.revenueThisMonth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          sub="Web + POS (USD)"
          accent
        />
        <KPICard
          label="Pedidos del Período"
          value={data.ordersThisMonth.toString()}
          sub={`${data.orderGrowth}% vs período ant.`}
        />
        <KPICard
          label="Pedidos Pendientes"
          value={data.pendingOrders.toString()}
          sub="Requieren atención"
        />
        <KPICard
          label="Clientes Totales"
          value={data.totalUsers.toString()}
          sub={`${data.totalProducts} productos activos`}
        />
      </div>

      {/* ── Gráficos ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Ventas (línea) */}
        <div className="border border-black bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-widest mb-4">
            Ventas por Día — {periodLabel}
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
              <XAxis dataKey="day" stroke={AXIS_COLOR} fontSize={11} tick={{ fill: AXIS_COLOR }} />
              <YAxis stroke={AXIS_COLOR} fontSize={11} tick={{ fill: AXIS_COLOR }}
                tickFormatter={(v) => `$${v}`} />
              <Tooltip
                contentStyle={{ backgroundColor: TOOLTIP_BG, border: TOOLTIP_BR, borderRadius: 0, boxShadow: '2px 2px 0 rgba(0,0,0,0.08)' }}
                labelStyle={{ color: '#000', fontWeight: 'bold', fontSize: 11 }}
                formatter={(v: any) => [`$${Number(v).toFixed(2)}`, 'Ventas USD']}
              />
              <Line
                type="monotone" dataKey="ventas" stroke="#000" strokeWidth={2}
                dot={{ fill: '#000', r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#000' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Estado de pedidos (donut) */}
        <div className="border border-black bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-widest mb-4">Estado de Pedidos</h3>
          {statusData.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-black/30 text-xs uppercase tracking-widest">
              Sin pedidos activos
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                  paddingAngle={2} dataKey="value">
                  {statusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: TOOLTIP_BG, border: TOOLTIP_BR, borderRadius: 0 }}
                  labelStyle={{ color: '#000', fontSize: 11 }}
                  formatter={(v: any, name: any) => [v, name]}
                />
                <Legend
                  verticalAlign="bottom" height={36}
                  formatter={(value) => (
                    <span style={{ color: '#000', fontSize: 11 }}>{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top productos (barras horizontales) */}
        {topProds.length > 0 && (
          <div className="border border-black bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-widest mb-4">Top 5 Productos</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topProds} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                <XAxis type="number" stroke={AXIS_COLOR} fontSize={11} tick={{ fill: AXIS_COLOR }} />
                <YAxis
                  dataKey="name" type="category" stroke={AXIS_COLOR} fontSize={10}
                  width={95} tick={{ fill: AXIS_COLOR }}
                  tickFormatter={(v: string) => v.length > 14 ? v.slice(0, 14) + '…' : v}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: TOOLTIP_BG, border: TOOLTIP_BR, borderRadius: 0 }}
                  formatter={(v: any, name: any) => [v, name === 'ventas' ? 'Unidades' : 'Ingresos']}
                />
                <Bar dataKey="ventas" fill="#000" radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Ingresos mensuales (área) */}
        {monthly.length > 0 && (
          <div className="border border-black bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-widest mb-4">Ingresos Mensuales (12 meses)</h3>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={monthly}>
                <defs>
                  <linearGradient id="gradIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#000" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#000" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                <XAxis dataKey="mes" stroke={AXIS_COLOR} fontSize={10} tick={{ fill: AXIS_COLOR }} />
                <YAxis stroke={AXIS_COLOR} fontSize={11} tick={{ fill: AXIS_COLOR }}
                  tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: TOOLTIP_BG, border: TOOLTIP_BR, borderRadius: 0 }}
                  formatter={(v: any) => [`$${Number(v).toFixed(2)}`, 'Ingresos']}
                />
                <Area type="monotone" dataKey="ingresos" stroke="#000" strokeWidth={2}
                  fillOpacity={1} fill="url(#gradIngresos)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Comparativa mes actual vs anterior */}
        <div className="border border-black bg-white p-4 lg:col-span-2">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-black/40 mb-1">Comparativa Mensual</p>
              <p className="text-sm font-medium">
                Este período:{' '}
                <span className="font-bold text-black">{data.ordersThisMonth} pedidos</span>
                {' '}vs{' '}
                <span className="text-black/50">{data.ordersLastMonth} del período anterior</span>
              </p>
            </div>
            <div className={`flex items-center gap-2 px-4 py-2 border text-sm font-bold uppercase tracking-widest ${
              data.ordersThisMonth >= data.ordersLastMonth
                ? 'border-black bg-black text-white'
                : 'border-black/30 bg-black/5 text-black/60'
            }`}>
              {data.ordersThisMonth >= data.ordersLastMonth ? '↑ En crecimiento' : '↓ Necesita atención'}
              <span className="text-xs font-normal opacity-70 ml-1">
                {parseFloat(data.orderGrowth) > 0 ? '+' : ''}{data.orderGrowth}%
              </span>
            </div>
          </div>

          {/* Barra visual de progreso */}
          <div className="mt-4">
            <div className="h-2 bg-black/5 w-full border border-black/10 relative overflow-hidden">
              {data.ordersLastMonth > 0 && (
                <div
                  className="h-full bg-black transition-all duration-500"
                  style={{ width: `${Math.min(100, (data.ordersThisMonth / Math.max(data.ordersThisMonth, data.ordersLastMonth)) * 100)}%` }}
                />
              )}
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-[10px] text-black/40 uppercase tracking-widest">Este período</span>
              <span className="text-[10px] text-black/40 uppercase tracking-widest">Meta: {data.ordersLastMonth || '—'}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
