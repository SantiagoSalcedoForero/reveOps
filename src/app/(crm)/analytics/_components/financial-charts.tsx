'use client'

import { useState, useMemo } from 'react'
import { formatCOP } from '@/lib/utils/time'
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts'
import type { DealProjectionRow } from '@/lib/analytics/queries'
import { ChevronUp, ChevronDown } from 'lucide-react'

const STAGE_LABELS: Record<string, string> = {
  quotation: 'Cotización',
  client_analysis: 'Análisis cliente',
  poc: 'Prueba de concepto',
  selected: 'Elegido proveedor',
  vendor_creation: 'Creación proveedor',
  signing: 'Firma y facturación',
  paid: 'Pago recibido',
  lost: 'Perdido',
}

interface Props {
  financialProjection: {
    monthlyRevenue: { month: string; real: number; projected: number }[]
    quarterlyConversion: { quarter: string; expected: number; won: number; lost: number; rate: number }[]
    avgPaymentCycleDays: number
    prevQuarterRate: number
    usedProjectionRate: number
    dealProjections: DealProjectionRow[]
  }
  pipelineTotals: { totalCop: number; totalUsd: number; weightedCop: number }
  exchangeRate: number | null
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-')
  const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
  return `${MONTHS[parseInt(m) - 1]} ${y.slice(2)}`
}

export function FinancialCharts({ financialProjection: fp, pipelineTotals, exchangeRate }: Props) {
  const chartData = fp.monthlyRevenue.map(r => ({
    month: monthLabel(r.month),
    real: r.real,
    projected: r.projected,
  }))

  const totalReal = fp.monthlyRevenue.reduce((s, r) => s + r.real, 0)
  const currentMonth = new Date().toISOString().slice(0, 7)
  const totalProjected = fp.monthlyRevenue
    .filter(r => r.month >= currentMonth)
    .reduce((s, r) => s + r.projected, 0)

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Pipeline activo" value={formatCOP(pipelineTotals.totalCop)}
          sub={exchangeRate ? `≈ USD ${Math.round(pipelineTotals.totalUsd).toLocaleString('en-US')}` : ''} />
        <KpiCard label="Pipeline ponderado" value={formatCOP(pipelineTotals.weightedCop)}
          sub="× probabilidad de cierre" />
        <KpiCard label="Ingresos reales" value={formatCOP(totalReal)}
          sub="total tratos cerrados" highlight />
        <KpiCard label="Ingresos proyectados" value={formatCOP(totalProjected)}
          sub={`desde ${monthLabel(currentMonth)} · ciclo ${fp.avgPaymentCycleDays}d`} />
      </div>

      {/* Gráfica: ingresos reales + proyección */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-1">Ingresos reales + proyección</p>
        <p className="text-[10px] text-gray-500 mb-3">
          Proyección = valor del trato × tasa de conversión del Q anterior al de cierre proyectado
          {fp.prevQuarterRate < 25
            ? ` (Q anterior fue ${fp.prevQuarterRate}%, se usa mínimo 25%)`
            : ` (Q anterior: ${fp.prevQuarterRate}%)`}
        </p>
        {chartData.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">Sin datos</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fill: '#9ca3af' }}
                  tickFormatter={v => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)}
                  axisLine={false} tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0]?.payload
                    return (
                      <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                        <p className="text-xs font-semibold text-gray-900 mb-1">{d.month}</p>
                        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500" /><span className="text-[11px] text-gray-700">Real</span><span className="text-[11px] font-bold text-gray-900 ml-auto">{formatCOP(d.real)}</span></div>
                        <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-violet-500" /><span className="text-[11px] text-gray-700">Proyectado</span><span className="text-[11px] font-bold text-gray-900 ml-auto">{formatCOP(d.projected)}</span></div>
                      </div>
                    )
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 10 }}
                  formatter={(value: string) => value === 'real' ? 'Ingresos reales' : 'Proyección'}
                />
                <Bar dataKey="real" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                <Line type="monotone" dataKey="projected" stroke="#7c3aed" strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3, fill: '#7c3aed' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tasa de conversión trimestral */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-1">Tasa de conversión trimestral</p>
        <p className="text-[10px] text-gray-500 mb-3">
          Tratos que debían cerrar en cada Q (fecha lead más antiguo + {fp.avgPaymentCycleDays}d ciclo pago promedio) → cerrados vs perdidos
        </p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={fp.quarterlyConversion} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="quarter" tick={{ fontSize: 10, fill: '#6b7280' }} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#7c3aed' }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0]?.payload as { quarter: string; expected: number; won: number; lost: number; rate: number }
                  return (
                    <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                      <p className="text-xs font-semibold text-gray-900 mb-1">{d.quarter}</p>
                      <p className="text-[11px] text-gray-800">Esperados: <b className="text-gray-900">{d.expected}</b></p>
                      <p className="text-[11px] text-emerald-600">Ganados: <b>{d.won}</b></p>
                      <p className="text-[11px] text-red-500">Perdidos: <b>{d.lost}</b></p>
                      <p className="text-[11px] font-bold text-violet-700 mt-1">Conversión: {d.rate}%</p>
                    </div>
                  )
                }}
              />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar yAxisId="left" dataKey="won" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name="Ganados" />
              <Bar yAxisId="left" dataKey="lost" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} name="Perdidos" />
              <Line yAxisId="right" type="monotone" dataKey="rate" stroke="#7c3aed" strokeWidth={2} dot={{ r: 4, fill: '#7c3aed', stroke: '#fff', strokeWidth: 2 }} name="% Conversión" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabla de tratos activos */}
      {fp.dealProjections.length > 0 && (
        <DealProjectionsTable deals={fp.dealProjections} avgDays={fp.avgPaymentCycleDays} />
      )}
    </div>
  )
}

function KpiCard({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? 'bg-emerald-50/40 border-emerald-200' : 'bg-white border-gray-200'}`}>
      <p className="text-[10px] uppercase tracking-wide text-gray-600 font-semibold">{label}</p>
      <p className={`text-2xl font-bold leading-tight mt-0.5 ${highlight ? 'text-emerald-700' : 'text-gray-900'}`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-500 mt-0.5">{sub}</p>}
    </div>
  )
}

type SortKey = 'projectedCloseDate' | 'valueCop' | 'projectedValue' | 'probability' | 'oldestLeadDate'
type SortDir = 'asc' | 'desc'

const SORTABLE_COLUMNS: { key: SortKey | null; label: string }[] = [
  { key: null, label: 'Trato' },
  { key: 'valueCop', label: 'Valor' },
  { key: null, label: 'Etapa' },
  { key: 'probability', label: 'Probabilidad' },
  { key: 'oldestLeadDate', label: 'Lead más antiguo' },
  { key: 'projectedCloseDate', label: 'Cierre proyectado' },
  { key: 'projectedValue', label: 'Valor proyectado' },
]

function DealProjectionsTable({ deals, avgDays }: { deals: DealProjectionRow[]; avgDays: number }) {
  const [sortKey, setSortKey] = useState<SortKey>('projectedCloseDate')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const sorted = useMemo(() => {
    return [...deals].sort((a, b) => {
      const va = a[sortKey]
      const vb = b[sortKey]
      let cmp: number
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb
      } else {
        cmp = String(va).localeCompare(String(vb))
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [deals, sortKey, sortDir])

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <p className="text-xs font-semibold text-gray-700 mb-1">Tratos activos en pipeline</p>
      <p className="text-[10px] text-gray-500 mb-3">
        Cierre proyectado = fecha lead más antiguo + {avgDays}d ciclo promedio
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100">
              {SORTABLE_COLUMNS.map(col => (
                <th key={col.label} className="px-3 py-2 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wide whitespace-nowrap">
                  {col.key ? (
                    <button onClick={() => toggleSort(col.key!)} className="inline-flex items-center gap-0.5 hover:text-violet-600 transition-colors">
                      {col.label}
                      {sortKey === col.key ? (
                        sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                      ) : (
                        <span className="w-3 h-3 inline-block opacity-0">·</span>
                      )}
                    </button>
                  ) : col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((d, i) => (
              <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="px-3 py-2.5 font-medium text-gray-900 max-w-[200px] truncate">{d.name}</td>
                <td className="px-3 py-2.5 text-gray-800 whitespace-nowrap">{formatCOP(d.valueCop)}</td>
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                    {STAGE_LABELS[d.stage] ?? d.stage}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <span className={`font-bold ${d.probability >= 60 ? 'text-emerald-600' : d.probability >= 30 ? 'text-amber-600' : 'text-red-500'}`}>
                    {d.probability}%
                  </span>
                </td>
                <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{d.oldestLeadDate}</td>
                <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{d.projectedCloseDate} <span className="text-gray-500">({d.projectedQuarter})</span></td>
                <td className="px-3 py-2.5 font-bold text-gray-900 whitespace-nowrap">{formatCOP(d.projectedValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
