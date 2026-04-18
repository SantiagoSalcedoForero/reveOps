'use client'

import { DailyCostChart } from './daily-cost-chart'
import { TopConversationsTable } from './top-conversations-table'
import { ConversationSourceChart } from './conversation-source-chart'
import { formatUSD, type BotUsageSummary, type BotUsageDaily } from '@/lib/bot-api'
import {
  MessageCircle, Calendar, Target, DollarSign, Star,
  Users, Bot, TrendingUp, Zap,
} from 'lucide-react'

interface CrmStats {
  totalLeadsFromBot: number
  botScheduledMeetings: number
  totalDemosScheduled: number
  sourceBreakdown: Record<string, number>
  avgSatisfaction: number | null
  avgQualifiedScore: number | null
}

interface Props {
  botSummary: BotUsageSummary | null
  botDaily: BotUsageDaily[]
  botError: string | null
  crmStats: CrmStats
}

export function BotAnalyticsView({ botSummary, botDaily, botError, crmStats }: Props) {
  if (botError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
        No se pudo conectar con el bot: {botError}
      </div>
    )
  }

  const totalConvs = botSummary?.total_conversations ?? 0
  const meetingsFromBot = crmStats.botScheduledMeetings
  const bookingRate = totalConvs > 0 ? (meetingsFromBot / totalConvs) * 100 : 0
  const avgCostPerConv = totalConvs > 0 ? Number(botSummary?.total_cost_usd ?? 0) / totalConvs : 0

  const totalLeads = Object.values(crmStats.sourceBreakdown).reduce((s, v) => s + v, 0)

  return (
    <div className="space-y-5">
      {/* KPIs principales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Conversaciones totales"
          value={totalConvs.toLocaleString()}
          sub={`${botSummary?.qualified_conversations ?? 0} calificadas`}
          icon={MessageCircle} color="bg-violet-50 text-violet-600"
        />
        <KpiCard
          label="Reuniones agendadas"
          value={meetingsFromBot.toLocaleString()}
          sub={`de ${crmStats.totalDemosScheduled} demos totales`}
          icon={Calendar} color="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          label="Tasa de agendamiento"
          value={`${bookingRate.toFixed(1)}%`}
          sub="conversaciones → reuniones"
          icon={Target} color="bg-blue-50 text-blue-600"
          highlight
        />
        <KpiCard
          label="Leads creados por bot"
          value={crmStats.totalLeadsFromBot.toLocaleString()}
          sub={`de ${totalLeads} leads totales`}
          icon={Bot} color="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Fuentes de leads + satisfacción */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-xs font-semibold text-gray-700 mb-3">Leads por fuente de creación</p>
          <ConversationSourceChart sourceBreakdown={crmStats.sourceBreakdown} />
        </div>

        <div className="space-y-3">
          {/* Satisfacción */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">Satisfacción promedio</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {crmStats.avgSatisfaction != null ? (
                <span className="inline-flex items-center gap-1">
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                  {crmStats.avgSatisfaction.toFixed(1)}/3
                </span>
              ) : '—'}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              {crmStats.avgSatisfaction != null ? 'rating post-conversación' : 'sin calificaciones aún'}
            </p>
          </div>

          {/* Score promedio */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">Score promedio</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {crmStats.avgQualifiedScore != null ? `${crmStats.avgQualifiedScore.toFixed(1)}/15` : '—'}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">leads calificados que agendaron</p>
          </div>

          {/* Mensajes */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">Mensajes totales</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {(botSummary?.total_messages ?? 0).toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              {avgCostPerConv > 0 ? `${formatUSD(avgCostPerConv)} por conversación` : 'costo por calcular'}
            </p>
          </div>
        </div>
      </div>

      {/* Costos */}
      {botSummary && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <KpiCard
            label="Costo total"
            value={formatUSD(botSummary.total_cost_usd)}
            sub={`${formatUSD(avgCostPerConv)} por conversación`}
            icon={DollarSign} color="bg-gray-50 text-gray-600"
          />
          <KpiCard
            label="Tokens consumidos"
            value={(botSummary.total_input_tokens + botSummary.total_output_tokens).toLocaleString()}
            sub={`In ${botSummary.total_input_tokens.toLocaleString()} · Out ${botSummary.total_output_tokens.toLocaleString()}`}
            icon={Zap} color="bg-gray-50 text-gray-600"
          />
          <CacheSavingsCard summary={botSummary} />
        </div>
      )}

      {/* Gráfico diario */}
      <section className="bg-white rounded-xl border border-gray-200 p-5">
        <p className="text-xs font-semibold text-gray-700 mb-1">Costo diario y conversaciones</p>
        <p className="text-[10px] text-gray-500 mb-3">Últimos 30 días</p>
        <DailyCostChart data={botDaily} />
      </section>

      {/* Top conversaciones */}
      <section className="bg-white rounded-xl border border-gray-200 p-5">
        <p className="text-xs font-semibold text-gray-700 mb-3">Top conversaciones por costo</p>
        <TopConversationsTable />
      </section>
    </div>
  )
}

function KpiCard({
  label, value, sub, icon: Icon, color, highlight = false,
}: {
  label: string; value: string; sub?: string
  icon: React.ComponentType<{ className?: string }>; color: string
  highlight?: boolean
}) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? 'bg-violet-50/40 border-violet-200' : 'bg-white border-gray-200'}`}>
      <div className="flex items-start justify-between mb-1.5">
        <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">{label}</p>
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <p className={`text-2xl font-bold leading-tight ${highlight ? 'text-violet-700' : 'text-gray-900'}`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-500 mt-0.5">{sub}</p>}
    </div>
  )
}

function CacheSavingsCard({ summary }: { summary: BotUsageSummary }) {
  const cacheRead = Number(summary.total_cache_read) || 0
  const cacheWrite = Number(summary.total_cache_write) || 0
  const totalCached = cacheRead + cacheWrite
  const savedUSD = (cacheRead * 0.9) / 1_000_000
  const cacheHitRate = totalCached > 0 ? (cacheRead / totalCached) * 100 : 0

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex items-start justify-between mb-1.5">
        <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">Ahorro por cache</p>
        <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-50 text-emerald-600">
          <TrendingUp className="w-3.5 h-3.5" />
        </div>
      </div>
      <p className="text-2xl font-bold leading-tight text-emerald-700">{formatUSD(savedUSD)}</p>
      <p className="text-[10px] text-gray-500 mt-0.5">
        hit rate {cacheHitRate.toFixed(0)}% · {cacheRead.toLocaleString()} tokens en cache
      </p>
    </div>
  )
}
