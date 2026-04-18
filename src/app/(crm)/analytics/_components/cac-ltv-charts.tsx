'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { formatCOP } from '@/lib/utils/time'
import { saveAcquisitionCost } from '@/lib/admin/actions'
import type { CACRow, ContractRow } from '@/lib/analytics/queries'
import { AlertTriangle } from 'lucide-react'

const CHANNEL_LABELS: Record<string, string> = {
  google_ads: 'Google Ads', seo: 'SEO', seo_descarga: 'SEO Descarga', referral: 'Referido',
  whatsapp_bot: 'WhatsApp Bot', direct: 'Directo', social: 'Social',
}
const CHANNELS = ['google_ads', 'seo', 'seo_descarga', 'referral', 'whatsapp_bot', 'direct', 'social']

interface Props {
  rows:         CACRow[]
  ltvData:      { arr: number; mrr: number; ltv: number; arpa: number; contracts: ContractRow[] }
  currentYear:  number
  currentMonth: number
}

function CACForm({ currentYear, currentMonth }: { currentYear: number; currentMonth: number }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [values, setValues] = useState<Record<string, string>>({})
  const [saved, setSaved]   = useState(false)
  const [error, setError]   = useState<string | null>(null)

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const entries = Object.entries(values).filter(([, v]) => v && Number(v.replace(/\D/g, '')) > 0)
    if (!entries.length) return

    startTransition(async () => {
      try {
        await Promise.all(entries.map(([channel, v]) =>
          saveAcquisitionCost(channel, currentYear, currentMonth, Number(v.replace(/\D/g, '')))
        ))
        setSaved(true); setError(null)
        setTimeout(() => setSaved(false), 2000)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  return (
    <form onSubmit={handleSave} className="space-y-3">
      <p className="text-[10px] text-gray-500">
        Inversión por canal — {new Date(currentYear, currentMonth - 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}
      </p>
      {error && <p className="text-[10px] text-red-500">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        {CHANNELS.map(ch => (
          <div key={ch}>
            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">{CHANNEL_LABELS[ch]}</label>
            <input
              value={values[ch] ? Number(values[ch]).toLocaleString('es-CO') : ''}
              onChange={e => setValues(v => ({ ...v, [ch]: e.target.value.replace(/\D/g, '') }))}
              className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400"
              placeholder="0"
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={isPending}
          className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
          {isPending ? 'Guardando...' : 'Guardar costos'}
        </button>
        {saved && <span className="text-xs text-violet-500">Guardado</span>}
      </div>
    </form>
  )
}

function CACTable({ rows, exchangeRate }: { rows: CACRow[]; exchangeRate?: number | null }) {
  if (!rows.length) return <p className="text-xs text-gray-400 py-3">Sin datos de CAC para este mes</p>

  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-gray-100 bg-gray-50/50">
          {['Canal', 'Inversión COP', 'Leads', 'CAC COP', exchangeRate ? 'CAC USD' : null]
            .filter(Boolean).map(h => (
              <th key={h!} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wide">{h}</th>
            ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-50">
        {rows.map(r => (
          <tr key={r.channel}>
            <td className="px-4 py-2.5 font-medium text-gray-700">{CHANNEL_LABELS[r.channel] ?? r.channel}</td>
            <td className="px-4 py-2.5 text-gray-600">{r.investment > 0 ? formatCOP(r.investment) : '—'}</td>
            <td className="px-4 py-2.5 text-gray-600">{r.leads}</td>
            <td className="px-4 py-2.5 font-semibold text-gray-800">{r.cac != null ? formatCOP(r.cac) : '—'}</td>
            {exchangeRate && <td className="px-4 py-2.5 text-gray-500">{r.cacUsd != null ? `$${r.cacUsd.toLocaleString('es-CO')}` : '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ContractsTable({ contracts }: { contracts: ContractRow[] }) {
  if (!contracts.length) return <p className="text-xs text-gray-400 py-3">Sin contratos registrados</p>

  const DURATION_LABELS: Record<string, string> = {
    '3_months': '3 meses', '6_months': '6 meses', '1_year': '1 año',
    '2_years': '2 años', '3_years': '3 años', '4_years': '4 años', '5_years': '5 años',
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/50">
            {['Empresa', 'Valor', 'Duración', 'Inicio', 'Vencimiento', 'Días para vencer'].map(h => (
              <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-600 uppercase tracking-wide whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {contracts.map(c => (
            <tr key={c.id}>
              <td className="px-4 py-2.5 font-medium text-gray-800">{c.company}</td>
              <td className="px-4 py-2.5 text-gray-700 font-semibold">{formatCOP(c.value)}</td>
              <td className="px-4 py-2.5 text-gray-500">{DURATION_LABELS[c.duration ?? ''] ?? c.duration ?? '—'}</td>
              <td className="px-4 py-2.5 text-gray-500">{c.startDate ? new Date(c.startDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</td>
              <td className="px-4 py-2.5 text-gray-500">{c.endDate ? new Date(c.endDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</td>
              <td className="px-4 py-2.5">
                {c.daysToExpiry == null ? <span className="text-gray-300">—</span>
                  : c.daysToExpiry < 0 ? <span className="text-red-500 font-medium flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Vencido</span>
                  : c.daysToExpiry < 60 ? <span className="text-red-500 font-semibold flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{c.daysToExpiry}d</span>
                  : <span className="text-gray-600">{c.daysToExpiry}d</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CacLtvCharts({ rows, ltvData, currentYear, currentMonth }: Props) {
  return (
    <div className="space-y-4">
      {/* LTV KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">ARR</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{ltvData.arr > 0 ? formatCOP(ltvData.arr) : '—'}</p>
          <p className="text-[10px] text-gray-500 mt-0.5">Ingresos anuales recurrentes</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">MRR</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{ltvData.mrr > 0 ? formatCOP(ltvData.mrr) : '—'}</p>
          <p className="text-[10px] text-gray-500 mt-0.5">ARR / 12</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">ARPA</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{ltvData.arpa > 0 ? formatCOP(ltvData.arpa) : '—'}</p>
          <p className="text-[10px] text-gray-500 mt-0.5">Promedio por cuenta / año</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">LTV Promedio</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{ltvData.ltv > 0 ? formatCOP(ltvData.ltv) : '—'}</p>
          <p className="text-[10px] text-gray-500 mt-0.5">ARPA × duración promedio</p>
        </div>
      </div>

      {/* CAC Section */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-4">CAC por canal</p>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <CACTable rows={rows} />
          </div>
          <div>
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-3">Registrar costos del mes</p>
            <CACForm currentYear={currentYear} currentMonth={currentMonth} />
          </div>
        </div>
      </div>

      {/* Contracts table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <p className="text-xs font-semibold text-gray-700">Contratos activos</p>
        </div>
        <ContractsTable contracts={ltvData.contracts} />
      </div>
    </div>
  )
}
