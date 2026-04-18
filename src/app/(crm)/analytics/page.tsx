import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getLeadsByMonth, getLeadsBySource, getLeadsByTrigger, getStageAvgDays, getSalesCycleAvgDays, getPaymentCycleAvgDays,
  getARR, getRevenue,
  getFunnelData, getLostReasonsByStage,
  getRevenueData, getExchangeRate, getPipelineTotals, getFinancialProjection,
  getCACData, getLTVData,
} from '@/lib/analytics/queries'
import { getBotSummary, getBotDaily } from '@/lib/bot-api'
import { AnalyticsTabs } from './_components/analytics-tabs'
import { YearPicker } from './_components/year-picker'

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const now    = new Date()

  // Año seleccionado (default: año actual)
  const selectedYear = Number(params.year) || now.getFullYear()
  const periodStart = `${selectedYear}-01-01`
  const periodEnd   = `${selectedYear + 1}-01-01`

  const [
    leadsByMonth,
    leadsBySource,
    leadsByTrigger,
    stageAvgDays,
    salesCycle,
    paymentCycle,
    funnelData,
    lostReasons,
    revenueData,
    exchangeRate,
    cacData,
    ltvData,
  ] = await Promise.all([
    getLeadsByMonth(12, new Date(selectedYear, 11, 31)),
    getLeadsBySource(periodStart, periodEnd),
    getLeadsByTrigger(periodStart, periodEnd),
    getStageAvgDays(),
    getSalesCycleAvgDays(),
    getPaymentCycleAvgDays(),
    getFunnelData(),
    getLostReasonsByStage(),
    getRevenueData(18),
    getExchangeRate(),
    getCACData(selectedYear, 12), // año completo
    getLTVData(),
  ])

  const pipelineTotals = await getPipelineTotals(exchangeRate ?? 4200)
  const arrData = await getARR(exchangeRate ?? 4200)
  const revenueData2 = await getRevenue(periodStart, periodEnd, exchangeRate ?? 4200)
  const financialProjection = await getFinancialProjection()

  // Bot analytics: fetch summary + daily + CRM-side stats
  let botSummary = null, botDaily: any[] = [], botError: string | null = null
  try {
    const [s, d] = await Promise.all([getBotSummary(), getBotDaily(30)])
    botSummary = s
    botDaily = d
  } catch (e) {
    botError = e instanceof Error ? e.message : 'Error conectando con el bot'
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let adminBot: any
  try { adminBot = createAdminClient() } catch { adminBot = await createClient() }

  const [
    { count: totalLeadsFromBot },
    { count: botScheduledMeetings },
    { data: allLeadsForSource },
    { data: satisfactionRows },
    { data: demoLeads },
  ] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (adminBot.from('leads') as any).select('id', { count: 'exact' }).eq('created_via', 'whatsapp_bot'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (adminBot.from('calendar_events') as any).select('id', { count: 'exact' }).eq('scheduled_by_bot', true),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (adminBot.from('leads') as any).select('created_via').is('deleted_at', null),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (adminBot.from('whatsapp_conversations') as any).select('satisfaction_rating').not('satisfaction_rating', 'is', null),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (adminBot.from('leads') as any).select('id').not('demo_scheduled_at', 'is', null).is('deleted_at', null),
  ])

  const sourceBreakdown: Record<string, number> = {}
  for (const l of ((allLeadsForSource ?? []) as any[])) {
    const via = l.created_via ?? 'unknown'
    sourceBreakdown[via] = (sourceBreakdown[via] ?? 0) + 1
  }

  let avgSatisfaction: number | null = null
  const satRows = (satisfactionRows ?? []) as { satisfaction_rating: number }[]
  if (satRows.length > 0) {
    avgSatisfaction = satRows.reduce((s, r) => s + r.satisfaction_rating, 0) / satRows.length
  }

  let avgQualifiedScore: number | null = null
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: scoreRows } = await (adminBot.from('whatsapp_conversations') as any)
      .select('final_score').eq('qualified', true).eq('meeting_scheduled', true).not('final_score', 'is', null)
    if (scoreRows && scoreRows.length > 0) {
      avgQualifiedScore = (scoreRows as { final_score: number }[]).reduce((a, r) => a + r.final_score, 0) / scoreRows.length
    }
  } catch { /* ignore */ }

  const botCrmStats = {
    totalLeadsFromBot: totalLeadsFromBot ?? 0,
    botScheduledMeetings: botScheduledMeetings ?? 0,
    totalDemosScheduled: (demoLeads ?? []).length,
    sourceBreakdown,
    avgSatisfaction,
    avgQualifiedScore,
  }

  // Profiles for CAC form (channels already in queries)
  const supabase  = await createClient()
  const { data: stageProbsRaw } = await (supabase.from('stage_probabilities') as any)
    .select('stage, probability')
  const stageProbs = Object.fromEntries(
    ((stageProbsRaw ?? []) as any[]).map((r: any) => [r.stage, r.probability])
  )

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-5 lg:p-7 max-w-7xl mx-auto">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-gray-900">Analytics</h1>
          <p className="text-xs text-gray-500 mt-0.5">Métricas del ciclo comercial</p>
        </div>

        {/* KPIs de ingreso */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-gray-400 font-semibold">ARR</p>
            <p className="text-2xl font-bold text-violet-600 leading-tight mt-0.5">
              ${arrData.arrCop.toLocaleString('es-CO')}
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5">
              {arrData.activeDeals} {arrData.activeDeals === 1 ? 'suscripción activa' : 'suscripciones activas'} · COP
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-gray-400 font-semibold">MRR</p>
            <p className="text-2xl font-bold text-indigo-600 leading-tight mt-0.5">
              ${arrData.mrrCop.toLocaleString('es-CO')}
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5">ARR ÷ 12 · COP</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-gray-400 font-semibold">Revenue {selectedYear}</p>
            <p className="text-2xl font-bold text-emerald-600 leading-tight mt-0.5">
              ${revenueData2.totalCop.toLocaleString('es-CO')}
            </p>
            <p className="text-[10px] text-gray-400 mt-0.5">
              {revenueData2.dealCount} {revenueData2.dealCount === 1 ? 'trato cerrado' : 'tratos cerrados'} en el año
            </p>
          </div>
        </div>
        <AnalyticsTabs
          initialTab={params.tab}
          lifecycleData={{ stageAvgDays, salesCycle, paymentCycle }}
          allData={{ leadsByMonth, leadsBySource, leadsByTrigger }}
          funnelData={{ stages: funnelData, lostReasons }}
          financialData={{ financialProjection, exchangeRate, pipelineTotals }}
          cacData={{ rows: cacData, ltvData, currentYear: now.getFullYear(), currentMonth: now.getMonth() + 1 }}
          botData={{ summary: botSummary, daily: botDaily, error: botError, crmStats: botCrmStats }}
        />
      </div>
    </div>
  )
}
