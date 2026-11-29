'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { getCashShiftReports, getFinancialReports } from '@/actions/admin.actions'
import type { CashShiftReport, FinancialReport, FinancialPeriod } from '@/actions/admin.actions'
import { generateFinancialReportPDF, generateCashClosurePDF } from '@/lib/pdf-generator'

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtUSD(n: number) {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtVES(n: number) {
  return `${n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs.`
}

function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('es-VE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// ── Tarjeta de estadística financiera ────────────────────────────────────────

function StatCard({
  label,
  value,
  sub,
}: {
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="border border-black p-4 min-w-0">
      <p className="text-[10px] uppercase tracking-widest text-black/40 mb-1">{label}</p>
      <p className="text-2xl font-bold font-mono tracking-tight truncate">{value}</p>
      {sub && <p className="text-xs text-black/40 mt-0.5 truncate">{sub}</p>}
    </div>
  )
}

// ── Fila de CashShift ─────────────────────────────────────────────────────────

function ShiftRow({
  shift,
  expanded,
  onToggle,
}: {
  shift: CashShiftReport
  expanded: boolean
  onToggle: () => void
}) {
  const diffSign = shift.difference !== null
    ? shift.difference >= 0 ? '+' : ''
    : null

  const diffColor = shift.difference === null
    ? ''
    : shift.difference >= 0
    ? 'text-black'
    : 'text-[--color-error] font-bold'

  return (
    <>
      {/* Fila principal */}
      <tr
        className="border-b border-black/10 cursor-pointer hover:bg-black/[0.02] transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-3 text-xs font-mono text-black/50 whitespace-nowrap">
          {fmtDate(shift.startTime)}
        </td>
        <td className="px-3 py-3 text-sm">
          <p className="font-medium">{shift.cashierName}</p>
          <p className="text-[11px] text-black/40 truncate max-w-[140px]">{shift.cashierEmail}</p>
        </td>
        <td className="px-3 py-3 text-sm font-mono text-right">{fmtUSD(shift.initialAmount)}</td>
        <td className="px-3 py-3 text-sm font-mono text-right">{fmtUSD(shift.totalSales)}</td>
        <td className="px-3 py-3 text-sm font-mono text-right">
          {shift.finalAmount !== null ? fmtUSD(shift.finalAmount) : '—'}
        </td>
        <td className={`px-3 py-3 text-sm font-mono text-right ${diffColor}`}>
          {shift.difference !== null ? `${diffSign}${fmtUSD(Math.abs(shift.difference))}` : '—'}
        </td>
        <td className="px-3 py-3 text-center">
          <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 border ${
            shift.status === 'OPEN'
              ? 'border-black/20 text-black/40'
              : 'border-black bg-black text-white'
          }`}>
            {shift.status === 'OPEN' ? 'Abierto' : 'Cerrado'}
          </span>
        </td>
        <td className="px-3 py-3 text-center text-black/30 text-xs select-none">
          {expanded ? '▲' : '▼'}
        </td>
      </tr>

      {/* Fila expandida: desglose */}
      {expanded && (
        <tr className="border-b border-black/10 bg-black/[0.015]">
          <td colSpan={8} className="px-4 py-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-black/40 uppercase tracking-wider">Inicio</span>
                <p className="font-mono mt-0.5">{fmtDate(shift.startTime)}</p>
              </div>
              <div>
                <span className="text-black/40 uppercase tracking-wider">Cierre</span>
                <p className="font-mono mt-0.5">{fmtDate(shift.endTime)}</p>
              </div>
              <div>
                <span className="text-black/40 uppercase tracking-wider">Esperado</span>
                <p className="font-mono mt-0.5">{fmtUSD(shift.initialAmount + shift.totalSales)}</p>
              </div>
              <div className="flex items-end justify-end">
                <button
                  onClick={() => generateCashClosurePDF({
                    ...shift,
                    startTime: shift.startTime.toISOString(),
                    endTime: shift.endTime ? shift.endTime.toISOString() : null,
                  })}
                  className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors bg-black text-white border border-black hover:bg-white hover:text-black"
                >
                  Imprimir Cierre Z
                </button>
              </div>
              {shift.notes && (
                <div className="col-span-2 sm:col-span-4 mt-2">
                  <span className="text-black/40 uppercase tracking-wider">Notas</span>
                  <p className="mt-0.5 text-black/70">{shift.notes}</p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// ── Módulo principal ──────────────────────────────────────────────────────────

export function CashClosureModule() {
  const [period, setPeriod] = useState<FinancialPeriod>('week')
  const [report, setReport] = useState<FinancialReport | null>(null)
  const [shifts, setShifts] = useState<CashShiftReport[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = async (p: FinancialPeriod) => {
    setIsLoading(true)
    setError(null)
    try {
      const [reportRes, shiftsRes] = await Promise.all([
        getFinancialReports(p),
        getCashShiftReports(50),
      ])

      if (reportRes.success && reportRes.data) setReport(reportRes.data)
      else setError(reportRes.error ?? 'Error de reporte')

      if (shiftsRes.success && shiftsRes.data) setShifts(shiftsRes.data)
    } catch {
      setError('Error al cargar los reportes')
    }
    setIsLoading(false)
  }

  useEffect(() => { loadData(period) }, [period])

  const PERIODS: { key: FinancialPeriod; label: string }[] = [
    { key: 'day',   label: 'Hoy' },
    { key: 'week',  label: '7 días' },
    { key: 'month', label: '30 días' },
  ]

  return (
    <div className="space-y-8">

      {/* ── Header + Selector de período ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-widest">Reporte Financiero Cruzado</h2>
          <p className="text-xs text-black/40 mt-0.5">Web + POS consolidado</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex border border-black">
            {PERIODS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setPeriod(key)}
                className={`px-4 py-2 text-xs uppercase tracking-widest transition-colors ${
                  period === key
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-black/5'
                } border-r border-black last:border-r-0`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              if (report) {
                generateFinancialReportPDF({
                  ...report,
                  topProducts: [], // Add topProducts and orders if needed from API, right now they might not be part of the base report type
                })
              }
            }}
            disabled={!report || isLoading}
            className="px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors bg-white text-black border border-black hover:bg-black hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            PDF Consolidado
          </button>
        </div>
      </div>

      {/* ── Estadísticas financieras ── */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0,1,2,3].map(i => (
            <div key={i} className="border border-black/10 p-4 h-20 animate-pulse bg-black/3" />
          ))}
        </div>
      ) : error ? (
        <div className="border border-[--color-error] bg-[--color-error] p-4 text-sm text-[--color-error]">{error}</div>
      ) : report ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard
            label="Ventas Web"
            value={fmtUSD(report.webSalesUSD)}
            sub={`${report.webOrderCount} orden${report.webOrderCount !== 1 ? 'es' : ''}`}
          />
          <StatCard
            label="Ventas POS"
            value={fmtUSD(report.posSalesUSD)}
            sub={`${report.posSaleCount} venta${report.posSaleCount !== 1 ? 's' : ''}`}
          />
          <StatCard
            label="Total USD"
            value={fmtUSD(report.totalSalesUSD)}
          />
          <StatCard
            label="Total VES"
            value={fmtVES(report.totalSalesVES)}
            sub={`Tasa: Bs. ${report.exchangeRate.toLocaleString('es-VE')}/USD`}
          />
        </div>
      ) : null}

      {/* ── Tabla de Cierre Z — Desglose por turno ── */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-widest mb-3 border-b border-black pb-2">
          Historial de Turnos (Cierre Z)
        </h3>

        {shifts.length === 0 ? (
          <div className="text-center py-12 text-black/30 text-xs uppercase tracking-widest">
            {isLoading ? 'Cargando turnos...' : 'Sin turnos registrados'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-black">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black bg-black text-white">
                  {[
                    'Apertura', 'Cajero', 'Inicial', 'Ventas', 'Real', 'Diferencia', 'Estado', ''
                  ].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-[10px] uppercase tracking-widest font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shifts.map(shift => (
                  <ShiftRow
                    key={shift.id}
                    shift={shift}
                    expanded={expandedId === shift.id}
                    onToggle={() => setExpandedId(prev => prev === shift.id ? null : shift.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-4 text-[10px] text-black/40 uppercase tracking-widest border-t border-black/5 pt-4">
        <span>Diferencia = Efectivo Real − (Inicial + Ventas POS)</span>
        <span className="text-[--color-error]">Rojo = Descuadre de caja</span>
      </div>
    </div>
  )
}
