import Link from 'next/link'
import { getDashboardStats } from '@/lib/analytics/queries'
import { formatCOP } from '@/lib/utils/time'
import { STAGE_LABELS } from '@/lib/pipeline/types'
import type { DealStage } from '@/lib/pipeline/types'
import { Users, TrendingUp, Calendar, Target } from 'lucide-react'

function pctChange(current: number, previous: number): { pct: number; direction: 'up' | 'down' | 'same' } {
  if (previous === 0 && current === 0) return { pct: 0, direction: 'same' }
  if (previous === 0) return { pct: 100, direction: 'up' }
  const pct = Math.round(((current - previous) / previous) * 100)
  return { pct: Math.abs(pct), direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'same' }
}

function MetricCard({
  label, value, sub, icon: Icon, accent, prev, prevLabel,
}: {
  label: string; value: string; sub?: string
  icon: React.ComponentType<{ className?: string }>; accent: string
  prev?: { current: number; previous: number }
  prevLabel?: string
}) {
  const change = prev ? pctChange(prev.current, prev.previous) : null
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-start justify-between mb-2">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${accent}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 leading-none">{value}</p>
      {sub && <p className="text-[10px] text-gray-400 mt-1">{sub}</p>}
      {change && change.direction !== 'same' && (
        <p className={`text-[10px] font-medium mt-1 ${change.direction === 'up' ? 'text-emerald-600' : 'text-red-500'}`}>
          {change.direction === 'up' ? '▲' : '▼'} {change.pct}% vs mes anterior
          {prevLabel && <span className="text-gray-400 font-normal"> · {prevLabel}</span>}
        </p>
      )}
      {change && change.direction === 'same' && prev && prev.previous > 0 && (
        <p className="text-[10px] text-gray-400 mt-1">= igual que mes anterior</p>
      )}
    </div>
  )
}

// Mini bar chart — pure SVG
function MiniBarChart({ bars }: { bars: { label: string; count: number }[] }) {
  const max = Math.max(...bars.map(b => b.count), 1)
  const n = bars.length || 1
  const padding = 10
  const gap = 6
  const W = 500
  const H = 80
  const barW = (W - padding * 2 - gap * (n - 1)) / n
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" className="overflow-visible">
      {bars.map((b, i) => {
        const bh = Math.max(3, (b.count / max) * H)
        const x  = padding + i * (barW + gap)
        const y  = H - bh
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={bh}
              rx="4" fill={b.count > 0 ? '#7c3aed' : '#f3f4f6'} opacity={0.85} />
            <text x={x + barW / 2} y={H + 14} textAnchor="middle"
              fontSize="10" fill="#9ca3af">{b.label}</text>
            {b.count > 0 && (
              <text x={x + barW / 2} y={y - 4} textAnchor="middle"
                fontSize="10" fill="#6b7280" fontWeight="600">{b.count}</text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

const STAGE_BADGE: Record<string, string> = {
  quotation:       'bg-blue-50 text-blue-600',
  client_analysis: 'bg-indigo-50 text-indigo-600',
  poc:             'bg-violet-50 text-violet-600',
  selected:        'bg-teal-50 text-teal-600',
  vendor_creation: 'bg-amber-50 text-amber-600',
  signing:         'bg-orange-50 text-orange-600',
  paid:            'bg-green-50 text-green-700',
  lost:            'bg-red-50 text-red-500',
}

export default async function DashboardPage() {
  const stats = await getDashboardStats()

  return (
    <div className="p-5 lg:p-7 max-w-7xl mx-auto">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-xs text-gray-500 mt-0.5">Resumen de actividad comercial</p>
      </div>

      {/* Metric cards — fila 1 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
        <MetricCard label="Leads este mes" value={String(stats.leadsThisMonth)}
          sub="nuevos este mes" icon={Users} accent="bg-violet-50 text-violet-500"
          prev={{ current: stats.leadsThisMonth, previous: stats.leadsLastMonth }} prevLabel={`${stats.leadsLastMonth} anterior`} />
        <MetricCard label="Pipeline activo" value={stats.pipelineTotal > 0 ? formatCOP(stats.pipelineTotal) : '—'}
          sub="en tratos activos" icon={TrendingUp} accent="bg-blue-50 text-blue-500" />
        <MetricCard label="Reuniones este mes" value={String(stats.meetingsThisMonth)}
          sub="agendadas" icon={Calendar} accent="bg-teal-50 text-teal-500"
          prev={{ current: stats.meetingsThisMonth, previous: stats.meetingsLastMonth }} prevLabel={`${stats.meetingsLastMonth} anterior`} />
        <MetricCard label="Ganados / Perdidos" value={`${stats.wonThisYear} / ${stats.lostThisYear}`}
          sub={`tratos en ${stats.currentYear}`} icon={Target} accent="bg-emerald-50 text-emerald-500" />
      </div>

      {/* Metric cards — fila 2 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <MetricCard label="Tasa de cierre" value={`${stats.closeRate}%`}
          sub={`ganados ÷ cotizaciones ${stats.currentYear}`} icon={Target} accent="bg-amber-50 text-amber-500" />
        <MetricCard label="Cotizaciones enviadas" value={String(stats.quotedThisMonth)}
          sub="este mes" icon={Users} accent="bg-cyan-50 text-cyan-500"
          prev={{ current: stats.quotedThisMonth, previous: stats.quotedLastMonth }} prevLabel={`${stats.quotedLastMonth} anterior`} />
        <MetricCard label="Ventas del mes" value={stats.salesThisMonthCop > 0 ? formatCOP(stats.salesThisMonthCop) : '—'}
          sub="tratos cerrados este mes" icon={TrendingUp} accent="bg-emerald-50 text-emerald-500"
          prev={{ current: stats.salesThisMonthCop, previous: stats.salesLastMonthCop }} />
        <MetricCard label="Valor perdido" value={stats.lostValueCop > 0 ? formatCOP(stats.lostValueCop) : '—'}
          sub={`en ${stats.currentYear}`} icon={Target} accent="bg-red-50 text-red-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Leads this week bar chart */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">
            Leads por día (últimos 7 días)
          </p>
          {stats.leadsPerDay.length > 0 ? (
            <MiniBarChart bars={stats.leadsPerDay} />
          ) : (
            <p className="text-xs text-gray-400 py-4 text-center">Sin datos</p>
          )}
        </div>

        {/* Recent deals */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Tratos recientes</p>
            <Link href="/pipeline" className="text-[10px] text-violet-500 hover:underline">Ver todos →</Link>
          </div>
          {stats.recentDeals.length === 0 ? (
            <p className="text-xs text-gray-400 py-3">Sin tratos</p>
          ) : (
            <ul className="space-y-2">
              {stats.recentDeals.map((d: any) => (
                <li key={d.id}>
                  <Link href={`/pipeline/${d.id}`} className="flex items-center gap-2 hover:bg-gray-50 rounded-lg px-2 py-1.5 -mx-2 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-800 truncate">{d.name}</p>
                      <p className="text-[10px] text-gray-400 truncate">{d.company?.name}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${STAGE_BADGE[d.stage] ?? 'bg-gray-100 text-gray-500'}`}>
                        {STAGE_LABELS[d.stage as DealStage] ?? d.stage}
                      </span>
                      {d.current_value_cop && (
                        <span className="text-[10px] font-semibold text-gray-700">
                          {formatCOP(d.current_value_cop)}
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming meetings */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Próximas reuniones</p>
          {stats.upcomingMeetings.length === 0 ? (
            <p className="text-xs text-gray-400 py-3">Sin reuniones próximas</p>
          ) : (
            <ul className="space-y-2.5">
              {stats.upcomingMeetings.map((m: any) => (
                <li key={m.id} className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-violet-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Calendar className="w-3.5 h-3.5 text-violet-500" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-800">{m.title ?? 'Reunión'}</p>
                    <p className="text-[10px] text-gray-400">
                      {new Date(m.start_time).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
