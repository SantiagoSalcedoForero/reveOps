'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts'
import type { Period } from './period-filter'

interface Props {
  allData: any
  period: Period
}

type LeadRow = { created_at: string; source: string | null; created_via_form: string | null; score: number | null }
type ContactRow = { created_at: string; score: number | null }

export function LeadAcquisitionCharts({ allData, period }: Props) {
  const [leads, setLeads] = useState<LeadRow[]>([])
  const [contacts, setContacts] = useState<ContactRow[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    setLoading(true)
    Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('leads') as any)
        .select('created_at, source, created_via_form, score')
        .is('deleted_at', null)
        .gte('created_at', period.start + 'T00:00:00')
        .lte('created_at', period.end + 'T23:59:59')
        .order('created_at'),
      // Contactos que fueron leads (tienen score) — para distribución de score
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('contacts') as any)
        .select('created_at, score')
        .is('deleted_at', null)
        .not('score', 'is', null)
        .gte('created_at', period.start + 'T00:00:00')
        .lte('created_at', period.end + 'T23:59:59'),
    ]).then(([lr, cr]) => {
      setLeads((lr.data ?? []) as LeadRow[])
      setContacts((cr.data ?? []) as ContactRow[])
      setLoading(false)
    })
  }, [period.start, period.end, supabase])

  // Leads por día
  const byDay = useMemo(() => {
    const map: Record<string, number> = {}
    for (const l of leads) {
      const d = new Date(l.created_at).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
      map[d] = (map[d] ?? 0) + 1
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  }, [leads])

  // Por fuente
  const bySource = useMemo(() => {
    const map: Record<string, number> = {}
    for (const l of leads) map[l.source ?? 'direct'] = (map[l.source ?? 'direct'] ?? 0) + 1
    return Object.entries(map).sort(([, a], [, b]) => b - a)
  }, [leads])

  // Por formulario
  const byForm = useMemo(() => {
    const map: Record<string, number> = {}
    for (const l of leads) {
      if (l.created_via_form) map[l.created_via_form] = (map[l.created_via_form] ?? 0) + 1
    }
    return Object.entries(map).sort(([, a], [, b]) => b - a)
  }, [leads])

  // Por score — leads + contactos (que alguna vez fueron leads con score)
  // Muestra TODOS los scores de 0 a 15 + "Sin score"
  const scoreData = useMemo(() => {
    const counts: Record<number | string, number> = {}
    counts['Sin score'] = 0
    for (let i = 0; i <= 15; i++) counts[i] = 0

    for (const l of leads) {
      if (l.score == null) { counts['Sin score']++; continue }
      const s = Math.min(15, Math.max(0, Math.round(l.score)))
      counts[s] = (counts[s] ?? 0) + 1
    }
    for (const c of contacts) {
      if (c.score == null) continue
      const s = Math.min(15, Math.max(0, Math.round(c.score)))
      counts[s] = (counts[s] ?? 0) + 1
    }

    return [
      { score: 'Sin score', count: counts['Sin score'] },
      ...Array.from({ length: 16 }, (_, i) => ({ score: String(i), count: counts[i] ?? 0 })),
    ]
  }, [leads, contacts])

  if (loading) return <div className="text-xs text-gray-400 py-8 text-center">Cargando...</div>

  const max = Math.max(...byDay.map(([, v]) => v), 1)

  return (
    <div className="space-y-5">
      {/* Leads por día — línea con tooltip */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-3">Leads por día · {period.label}</p>
        {byDay.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">Sin leads en este período</p>
        ) : (
          <LeadsDailyChart data={byDay} />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Fuentes */}
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <p className="text-xs font-semibold text-gray-700 mb-3">Fuentes de leads</p>
          <BarList items={bySource} total={leads.length} color="#7c3aed" />
        </div>

        {/* Formularios */}
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <p className="text-xs font-semibold text-gray-700 mb-3">Formulario de origen</p>
          <BarList items={byForm} total={leads.length} color="#2563eb" />
        </div>
      </div>

      {/* Score distribution — barras verticales */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-1">Distribución de score</p>
        <p className="text-[10px] text-gray-400 mb-3">Leads + contactos que fueron leads · {period.label}</p>
        <ScoreBarChart data={scoreData} />
      </div>
    </div>
  )
}

function BarList({ items, total, color }: { items: [string, number][]; total: number; color: string }) {
  const max = items[0]?.[1] ?? 1
  if (items.length === 0) return <p className="text-xs text-gray-400">Sin datos</p>
  return (
    <div className="space-y-2">
      {items.slice(0, 10).map(([label, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0
        return (
          <div key={label} className="flex items-center gap-2 text-xs">
            <span className="w-32 truncate text-gray-700 shrink-0">{label}</span>
            <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${(count / max) * 100}%`, backgroundColor: color, opacity: 0.75 }} />
            </div>
            <span className="text-gray-500 shrink-0 w-16 text-right">{count} ({pct}%)</span>
          </div>
        )
      })}
    </div>
  )
}

function LeadsDailyChart({ data }: { data: [string, number][] }) {
  // Solo hasta hoy (no mostrar fechas futuras en 0)
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
  const chartData = data
    .filter(([d]) => d <= today)
    .map(([date, count]) => ({
      date,
      label: new Date(date + 'T12:00:00').toLocaleDateString('es-CO', {
        day: 'numeric', month: 'short', timeZone: 'America/Bogota',
      }),
      fullLabel: new Date(date + 'T12:00:00').toLocaleDateString('es-CO', {
        weekday: 'long', day: 'numeric', month: 'short', timeZone: 'America/Bogota',
      }),
      leads: count,
    }))

  // Mostrar cada N labels en el eje X para no saturar
  const interval = Math.max(1, Math.floor(chartData.length / 15))

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="leadsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            interval={interval}
            axisLine={{ stroke: '#e5e7eb' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as { fullLabel: string; leads: number; date: string }
              return (
                <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                  <p className="text-xs font-semibold text-gray-900 capitalize">{d.fullLabel}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 rounded-full bg-violet-600" />
                    <span className="text-xs text-gray-700">Leads</span>
                    <span className="text-xs font-bold text-gray-900 ml-auto">{d.leads}</span>
                  </div>
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="leads"
            stroke="#7c3aed"
            strokeWidth={2}
            fill="url(#leadsGradient)"
            dot={{ r: 2, fill: '#7c3aed', strokeWidth: 0 }}
            activeDot={{ r: 4, fill: '#7c3aed', stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

const SCORE_COLORS: Record<string, string> = {
  'Sin score': '#d1d5db',
  '0': '#ef4444', '1': '#ef4444', '2': '#f97316', '3': '#f97316',
  '4': '#f59e0b', '5': '#f59e0b', '6': '#eab308', '7': '#eab308',
  '8': '#84cc16', '9': '#22c55e', '10': '#22c55e', '11': '#10b981',
  '12': '#14b8a6', '13': '#7c3aed', '14': '#7c3aed', '15': '#7c3aed',
}

function ScoreBarChart({ data }: { data: { score: string; count: number }[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
          <XAxis
            dataKey="score"
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            axisLine={{ stroke: '#e5e7eb' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as { score: string; count: number }
              const label = d.score === 'Sin score' ? 'Sin score' : `Score ${d.score}/15`
              return (
                <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                  <p className="text-xs font-semibold text-gray-900">{label}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SCORE_COLORS[d.score] ?? '#7c3aed' }} />
                    <span className="text-xs text-gray-700">Leads + contactos</span>
                    <span className="text-xs font-bold text-gray-900 ml-auto">{d.count}</span>
                  </div>
                </div>
              )
            }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {data.map((d, i) => (
              <Cell key={i} fill={SCORE_COLORS[d.score] ?? '#7c3aed'} fillOpacity={d.count > 0 ? 0.85 : 0.2} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
