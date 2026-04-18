import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LeadMonthData {
  month: string
  visitor: number
  lead: number
  qualified: number
  converted: number
  total: number
}

export interface SourceData { source: string; count: number; pct: number }

export interface FunnelStage {
  stage: string
  label: string
  count: number
  pct: number         // global: vs visitors (top of funnel)
  pctStep: number     // step: vs previous non-zero stage
  avgDays: number | null
}

export interface RevenueMonth {
  key: string        // "2025-01"
  label: string      // "Ene 2025"
  actual: number | null
  target: number | null
  projection: number | null
  dealCount: number
}

export interface CACRow {
  channel: string
  investment: number
  leads: number
  cac: number | null
  cacUsd: number | null
}

export interface ContractRow {
  id: string
  company: string
  value: number
  duration: string | null
  startDate: string | null
  endDate: string | null
  daysToExpiry: number | null
}

export interface BotStats {
  total: number
  qualified: number
  meetingScheduled: number
  dealCreated: number
  avgScore: number | null
}

export interface ScoreBucket { label: string; count: number; isHigh: boolean }

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MONTH_LABELS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}
function monthLabel(key: string) {
  const [y, m] = key.split('-')
  return `${MONTH_LABELS[parseInt(m) - 1]} ${y}`
}
function lastNMonths(n: number): string[] {
  return lastNMonthsFrom(n, new Date())
}

function lastNMonthsFrom(n: number, ref: Date): string[] {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(ref.getFullYear(), ref.getMonth() - i, 1)
    keys.push(monthKey(dt))
  }
  return keys
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export async function getLeadsByMonth(months = 12, endDate?: Date): Promise<LeadMonthData[]> {
  try {
    const supabase = await createClient()
    const ref = endDate ?? new Date()
    const start = new Date(ref)
    start.setMonth(start.getMonth() - months + 1)
    start.setDate(1)
    const end = new Date(ref)
    end.setMonth(end.getMonth() + 1); end.setDate(1)

    const { data } = await (supabase.from('leads') as any)
      .select('status, created_at, lead_classification')
      .is('deleted_at', null)
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())

    const keys = lastNMonthsFrom(months, ref)
    const map = new Map<string, LeadMonthData>()
    keys.forEach(k => map.set(k, { month: k, visitor: 0, lead: 0, qualified: 0, converted: 0, total: 0 }))

    const bogotaMonthKey = (iso: string) => new Intl.DateTimeFormat('en-CA', {
      year: 'numeric', month: '2-digit',
      timeZone: 'America/Bogota',
    }).format(new Date(iso)).slice(0, 7)

    for (const row of (data ?? [])) {
      const k = bogotaMonthKey(row.created_at as string)
      if (!map.has(k)) continue
      const entry = map.get(k)!
      const s = row.status as string
      const classification = row.lead_classification as string | null

      // Cumulative: all records count as visitors (everyone was a visitor once)
      entry.visitor++
      // All non-visitor statuses count as leads
      if (s !== 'visitor') entry.lead++
      // Qualified = score passed OR already converted/client (if they became contact, they're qualified)
      if ((classification && classification !== 'NO_CALIFICA') || s === 'converted' || s === 'client') entry.qualified++
      // Converted = contacts + clients
      if (s === 'converted' || s === 'client') entry.converted++

      entry.total++
    }

    return keys.map(k => map.get(k)!)
  } catch { return [] }
}

export async function getLeadsBySource(start?: string, end?: string): Promise<SourceData[]> {
  try {
    const supabase = await createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let qb: any = (supabase.from('leads') as any).select('source').is('deleted_at', null)
    if (start) qb = qb.gte('created_at', start)
    if (end)   qb = qb.lt('created_at', end)
    const { data } = await qb
    const counts: Record<string, number> = {}
    for (const r of (data ?? [])) {
      const s = r.source ?? 'direct'
      counts[s] = (counts[s] ?? 0) + 1
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0)
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .map(([source, count]) => ({ source, count, pct: total ? Math.round(count / total * 100) : 0 }))
  } catch { return [] }
}

export async function getLeadsByTrigger(start?: string, end?: string): Promise<SourceData[]> {
  try {
    const supabase = await createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let qb: any = (supabase.from('leads') as any).select('conversion_trigger').is('deleted_at', null).not('conversion_trigger', 'is', null)
    if (start) qb = qb.gte('created_at', start)
    if (end)   qb = qb.lt('created_at', end)
    const { data } = await qb
    const counts: Record<string, number> = {}
    for (const r of (data ?? [])) {
      const t = r.conversion_trigger as string
      counts[t] = (counts[t] ?? 0) + 1
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0)
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([source, count]) => ({ source, count, pct: total ? Math.round(count / total * 100) : 0 }))
  } catch { return [] }
}

/**
 * Promedio de días entre la adquisición del lead y la entrada a una etapa target.
 *
 * REGLAS:
 * - Solo tratos cerrados positivamente (stage = 'paid')
 * - Solo el PRIMER trato de cada empresa (el más lento, que es lo que importa medir)
 * - El inicio del ciclo = lead.created_at del lead más antiguo vinculado al trato
 * - Si no tiene lead → usa deal.created_at
 */
async function getCycleAvgDays(targetStage: string): Promise<{ avgDays: number | null; count: number }> {
  try {
    const supabase = await createClient()

    // Solo tratos cerrados positivamente (paid)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: paidDeals } = await (supabase.from('deals') as any)
      .select('id, company_id, created_at')
      .eq('stage', 'paid')
      .is('deleted_at', null)
      .order('created_at', { ascending: true })

    if (!paidDeals || paidDeals.length === 0) return { avgDays: null, count: 0 }

    // Filtrar: solo el PRIMER trato por empresa
    const seenCompanies = new Set<string>()
    const firstDeals: any[] = []
    for (const d of paidDeals as any[]) {
      const key = d.company_id ?? d.id
      if (seenCompanies.has(key)) continue
      seenCompanies.add(key)
      firstDeals.push(d)
    }

    const dealIds = firstDeals.map((d: any) => d.id)

    // Stage history para la etapa target
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: history } = await (supabase.from('deal_stage_history_view') as any)
      .select('deal_id, entered_at')
      .eq('stage', targetStage)
      .in('deal_id', dealIds)

    if (!history || history.length === 0) return { avgDays: null, count: 0 }

    // Lead/contacto más antiguo de cada trato (deal_leads + deal_contacts)
    const [{ data: dlRows }, { data: dcRows }] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_leads') as any).select('deal_id, lead:leads!lead_id(created_at)').in('deal_id', dealIds),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_contacts') as any).select('deal_id, contact:contacts!contact_id(created_at)').in('deal_id', dealIds),
    ])
    const oldestLeadByDeal = new Map<string, string>()
    for (const dl of ((dlRows ?? []) as any[])) {
      const d = dl.lead?.created_at; if (!d) continue
      const cur = oldestLeadByDeal.get(dl.deal_id)
      if (!cur || new Date(d) < new Date(cur)) oldestLeadByDeal.set(dl.deal_id, d)
    }
    for (const dc of ((dcRows ?? []) as any[])) {
      const d = dc.contact?.created_at; if (!d) continue
      const cur = oldestLeadByDeal.get(dc.deal_id)
      if (!cur || new Date(d) < new Date(cur)) oldestLeadByDeal.set(dc.deal_id, d)
    }

    const histByDeal = new Map<string, string>(
      (history as any[]).map(h => [h.deal_id, h.entered_at])
    )

    const days: number[] = []
    for (const d of firstDeals) {
      const targetDate = histByDeal.get(d.id)
      if (!targetDate) continue
      const cycleStart = oldestLeadByDeal.get(d.id) ?? d.created_at
      if (!cycleStart) continue
      const delta = (new Date(targetDate).getTime() - new Date(cycleStart).getTime()) / 86_400_000
      if (delta >= 0) days.push(delta)
    }

    if (days.length === 0) return { avgDays: null, count: 0 }
    const avg = days.reduce((a, b) => a + b, 0) / days.length
    return { avgDays: Math.round(avg), count: days.length }
  } catch {
    return { avgDays: null, count: 0 }
  }
}

/** Ciclo de venta: lead → entrada a Elegido proveedor (solo paid, solo primer trato por empresa) */
export async function getSalesCycleAvgDays() {
  return getCycleAvgDays('selected')
}

/** Ciclo de pago: lead → entrada a Pago recibido (solo paid, solo primer trato por empresa) */
export async function getPaymentCycleAvgDays() {
  return getCycleAvgDays('paid')
}

// ============================================================================
// Proyección financiera
// ============================================================================

export interface DealProjectionRow {
  name: string
  valueCop: number
  currency: string
  stage: string
  probability: number
  oldestLeadDate: string
  projectedCloseDate: string
  projectedQuarter: string
  projectedValue: number
}

export async function getFinancialProjection(): Promise<{
  monthlyRevenue: { month: string; real: number; projected: number }[]
  quarterlyConversion: { quarter: string; expected: number; won: number; lost: number; rate: number }[]
  avgPaymentCycleDays: number
  prevQuarterRate: number
  usedProjectionRate: number
  dealProjections: DealProjectionRow[]
}> {
  try {
    const supabase = await createClient()
    const rate = await getExchangeRate() ?? 4200
    const cycleStat = await getPaymentCycleAvgDays()
    const avgDays = cycleStat.avgDays ?? 90

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: paidHistory } = await (supabase.from('deal_stage_history_view') as any)
      .select('deal_id, entered_at').eq('stage', 'paid')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: allDeals } = await (supabase.from('deals') as any)
      .select('id, name, current_value_cop, currency, stage, company_id, created_at, lead_id, probability')
      .is('deleted_at', null)

    const dealMap = new Map<string, any>(((allDeals ?? []) as any[]).map(d => [d.id, d]))

    // Ingresos reales por mes
    const realByMonth: Record<string, number> = {}
    for (const h of ((paidHistory ?? []) as any[])) {
      const d = dealMap.get(h.deal_id); if (!d) continue
      const month = h.entered_at?.slice(0, 7); if (!month) continue
      const cop = d.currency === 'USD' ? Math.round((d.current_value_cop ?? 0) * rate) : (d.current_value_cop ?? 0)
      realByMonth[month] = (realByMonth[month] ?? 0) + cop
    }

    // Lead/contacto más antiguo de cada deal
    const allIds = ((allDeals ?? []) as any[]).map(d => d.id)
    const safeIds = allIds.length > 0 ? allIds : ['__none__']
    const [{ data: dlRows }, { data: dcRows }] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_leads') as any).select('deal_id, lead:leads!lead_id(created_at)').in('deal_id', safeIds),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_contacts') as any).select('deal_id, contact:contacts!contact_id(created_at)').in('deal_id', safeIds),
    ])
    const oldestByDeal = new Map<string, string>()
    for (const r of ((dlRows ?? []) as any[])) {
      const dt = r.lead?.created_at; if (!dt) continue
      const cur = oldestByDeal.get(r.deal_id)
      if (!cur || new Date(dt) < new Date(cur)) oldestByDeal.set(r.deal_id, dt)
    }
    for (const r of ((dcRows ?? []) as any[])) {
      const dt = r.contact?.created_at; if (!dt) continue
      const cur = oldestByDeal.get(r.deal_id)
      if (!cur || new Date(dt) < new Date(cur)) oldestByDeal.set(r.deal_id, dt)
    }

    // Tasa de conversión trimestral
    const now = new Date()
    const currentQ = Math.floor(now.getMonth() / 3)
    const quarters: { quarter: string; expected: number; won: number; lost: number; rate: number }[] = []
    for (let q = 0; q < 4; q++) {
      const qStart = new Date(now.getFullYear(), q * 3, 1)
      const qEnd = new Date(now.getFullYear(), (q + 1) * 3, 1)
      let expected = 0, won = 0, lost = 0
      for (const d of ((allDeals ?? []) as any[])) {
        const acq = oldestByDeal.get(d.id) ?? d.created_at; if (!acq) continue
        const proj = new Date(new Date(acq).getTime() + avgDays * 86_400_000)
        if (proj >= qStart && proj < qEnd) {
          expected++
          if (d.stage === 'paid') won++
          if (d.stage === 'lost') lost++
        }
      }
      quarters.push({ quarter: `Q${q + 1} ${now.getFullYear()}`, expected, won, lost, rate: expected > 0 ? Math.round((won / expected) * 100) : 0 })
    }

    // Para la leyenda: tasa del Q anterior al actual
    const prevQ = currentQ > 0 ? currentQ - 1 : 3
    const rawPct = quarters[prevQ]?.rate ?? 0

    // Proyección por mes — usa la tasa del Q ANTERIOR al Q donde cae el trato (piso 25%)
    const activeDeals = ((allDeals ?? []) as any[]).filter(d => d.stage !== 'paid' && d.stage !== 'lost')
    const projByMonth: Record<string, number> = {}
    const dealProjections: DealProjectionRow[] = []
    for (const d of activeDeals) {
      const acq = oldestByDeal.get(d.id) ?? d.created_at; if (!acq) continue
      const proj = new Date(new Date(acq).getTime() + avgDays * 86_400_000)
      const month = proj.toISOString().slice(0, 7)
      const projQ = Math.floor(proj.getMonth() / 3)
      const prevQIdx = projQ > 0 ? projQ - 1 : 3
      const prevQRate = quarters[prevQIdx]?.rate ?? 0
      const convPct = Math.max(prevQRate, 25) / 100
      const cop = d.currency === 'USD' ? Math.round((d.current_value_cop ?? 0) * rate) : (d.current_value_cop ?? 0)
      projByMonth[month] = (projByMonth[month] ?? 0) + Math.round(cop * convPct)
      dealProjections.push({
        name: d.name ?? 'Sin nombre',
        valueCop: cop,
        currency: d.currency ?? 'COP',
        stage: d.stage,
        probability: d.probability ?? 0,
        oldestLeadDate: new Date(acq).toISOString().slice(0, 10),
        projectedCloseDate: proj.toISOString().slice(0, 10),
        projectedQuarter: `Q${projQ + 1} ${proj.getFullYear()}`,
        projectedValue: Math.round(cop * convPct),
      })
    }

    // Unir: últimos 12 meses hasta el último mes con datos (sin saltar vacíos)
    const todayMonth = now.toISOString().slice(0, 7)
    const allKeys = [...Object.keys(realByMonth), ...Object.keys(projByMonth)]
    const lastMonth = allKeys.length > 0 ? allKeys.sort().pop()! : todayMonth
    const months: { month: string; real: number; projected: number }[] = []
    for (let i = -12; i <= 24; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() + i, 1)
      const key = dt.toISOString().slice(0, 7)
      if (key > lastMonth) break
      const real = realByMonth[key] ?? 0
      const projected = projByMonth[key] ?? 0
      months.push({ month: key, real, projected })
    }

    return {
      monthlyRevenue: months,
      quarterlyConversion: quarters,
      avgPaymentCycleDays: avgDays,
      prevQuarterRate: rawPct,
      usedProjectionRate: Math.max(rawPct, 25),
      dealProjections,
    }
  } catch {
    return { monthlyRevenue: [], quarterlyConversion: [], avgPaymentCycleDays: 0, prevQuarterRate: 0, usedProjectionRate: 25, dealProjections: [] }
  }
}

// ============================================================================
// ARR / MRR / Revenue basados en quotation_items
// ============================================================================

function annualizedFromItem(it: {
  item_type: string
  amount_cop: number
  amount_usd: number | null
  currency: string
  subscription_period: string | null
}, exchangeRate: number): number {
  // Convertimos a COP
  const cop = it.currency === 'USD' && it.amount_usd
    ? it.amount_usd * exchangeRate
    : (it.amount_cop ?? 0)

  if (it.item_type === 'addon_monthly') return cop * 12
  if (it.item_type === 'subscription_saas' && it.subscription_period) {
    const months: Record<string, number> = {
      quarterly: 3, semiannual: 6, annual: 12, biannual: 24, triennial: 36,
    }
    return cop * (12 / (months[it.subscription_period] ?? 12))
  }
  return 0
}

/**
 * ARR: suma de suscripciones activas (deals en 'paid' con subscription_end_date
 * en el futuro, o sin end_date), anualizadas.
 */
export async function getARR(exchangeRate: number): Promise<{ arrCop: number; mrrCop: number; activeDeals: number }> {
  try {
    const supabase = await createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: paid } = await (supabase.from('deals') as any)
      .select('id, subscription_end_date')
      .eq('stage', 'paid')
    const todayStr = new Date().toISOString().slice(0, 10)
    const activeIds = ((paid ?? []) as any[])
      .filter(d => !d.subscription_end_date || d.subscription_end_date >= todayStr)
      .map(d => d.id)

    if (activeIds.length === 0) return { arrCop: 0, mrrCop: 0, activeDeals: 0 }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: items } = await (supabase.from('quotation_items') as any)
      .select('item_type, amount_cop, amount_usd, currency, subscription_period, deal_id')
      .in('deal_id', activeIds)

    const arr = ((items ?? []) as any[]).reduce((sum, it) => sum + annualizedFromItem(it, exchangeRate), 0)
    return { arrCop: Math.round(arr), mrrCop: Math.round(arr / 12), activeDeals: activeIds.length }
  } catch {
    return { arrCop: 0, mrrCop: 0, activeDeals: 0 }
  }
}

/**
 * Revenue del período: suma TOTAL (incluye one-time) de todos los items de
 * deals que entraron a 'paid' dentro del rango [start, end).
 */
export async function getRevenue(start: string, end: string, exchangeRate: number): Promise<{ totalCop: number; dealCount: number }> {
  try {
    const supabase = await createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: history } = await (supabase.from('deal_stage_history_view') as any)
      .select('deal_id, entered_at')
      .eq('stage', 'paid')
      .gte('entered_at', start)
      .lt('entered_at', end)
    const dealIds = Array.from(new Set(((history ?? []) as any[]).map(h => h.deal_id)))
    if (dealIds.length === 0) return { totalCop: 0, dealCount: 0 }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: items } = await (supabase.from('quotation_items') as any)
      .select('amount_cop, amount_usd, currency, deal_id')
      .in('deal_id', dealIds)

    const total = ((items ?? []) as any[]).reduce((sum, it) => {
      const cop = it.currency === 'USD' && it.amount_usd
        ? it.amount_usd * exchangeRate
        : (it.amount_cop ?? 0)
      return sum + cop
    }, 0)
    return { totalCop: Math.round(total), dealCount: dealIds.length }
  } catch {
    return { totalCop: 0, dealCount: 0 }
  }
}

/**
 * Promedio de días por etapa del pipeline.
 * Solo considera tratos cerrados positivamente (stage='paid')
 * y el primer trato de cada empresa.
 * Las etapas por las que un trato no pasó NO cuentan como 0.
 */
export async function getStageAvgDays(): Promise<Record<string, number>> {
  try {
    const supabase = await createClient()

    // Solo tratos paid, primer trato por empresa
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: paidDeals } = await (supabase.from('deals') as any)
      .select('id, company_id, created_at')
      .eq('stage', 'paid')
      .is('deleted_at', null)
      .order('created_at', { ascending: true })

    if (!paidDeals || paidDeals.length === 0) return {}

    const seenCompanies = new Set<string>()
    const dealIds: string[] = []
    for (const d of paidDeals as any[]) {
      const key = d.company_id ?? d.id
      if (seenCompanies.has(key)) continue
      seenCompanies.add(key)
      dealIds.push(d.id)
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from('deal_stage_history_view') as any)
      .select('stage, duration_hours, deal_id')
      .not('duration_hours', 'is', null)
      .in('deal_id', dealIds)

    const sums: Record<string, number[]> = {}
    for (const r of (data ?? [])) {
      const s = r.stage as string
      if (!sums[s]) sums[s] = []
      sums[s].push(r.duration_hours as number)
    }
    const result: Record<string, number> = {}
    for (const [stage, hours] of Object.entries(sums)) {
      result[stage] = Math.round(hours.reduce((a, b) => a + b, 0) / hours.length / 24)
    }
    return result
  } catch { return {} }
}

export async function getFunnelData(start?: string, end?: string): Promise<FunnelStage[]> {
  try {
    const supabase = await createClient()
    const STAGE_LABELS: Record<string, string> = {
      visitor: 'Visitantes', lead: 'Leads', qualified: 'Calificados', converted: 'Contactos',
      quotation: 'Cotización', client_analysis: 'Análisis cliente', poc: 'POC',
      selected: 'Elegido', vendor_creation: 'Creación proveedor', signing: 'Firma', paid: 'Pago',
    }
    const FUNNEL_STAGES = ['visitor','lead','qualified','converted','quotation','client_analysis','poc','selected','vendor_creation','signing','paid']
    const DEAL_FUNNEL_ORDER = ['quotation','client_analysis','poc','selected','vendor_creation','signing','paid']

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let leadsQ: any = (supabase.from('leads') as any).select('status, lead_classification, created_at').is('deleted_at', null)
    if (start) leadsQ = leadsQ.gte('created_at', start)
    if (end)   leadsQ = leadsQ.lt('created_at', end)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let dealsQ: any = (supabase.from('deals') as any).select('id, stage, created_at').is('deleted_at', null)
    if (start) dealsQ = dealsQ.gte('created_at', start)
    if (end)   dealsQ = dealsQ.lt('created_at', end)
    const [{ data: leads }, { data: deals }] = await Promise.all([leadsQ, dealsQ])

    const allLeads = leads ?? []
    const allDeals = deals ?? []
    const totalLeads = allLeads.length

    // Cumulative counts for lead funnel stages
    const visitorsCount = totalLeads
    const leadsCount = allLeads.filter((r: any) => r.status !== 'visitor').length
    const qualifiedCount = allLeads.filter((r: any) => {
      const cls = r.lead_classification as string | null
      const s = r.status as string
      return (cls && cls !== 'NO_CALIFICA') || s === 'converted' || s === 'client'
    }).length
    const convertedCount = allLeads.filter((r: any) => r.status === 'converted' || r.status === 'client').length

    // Cumulative counts for deal stages — each deal counts for its current stage AND all earlier stages
    // (because it already passed through them). Exclude 'lost' from the funnel flow.
    const dealCounts: Record<string, number> = {}
    for (const stage of DEAL_FUNNEL_ORDER) dealCounts[stage] = 0

    for (const d of allDeals) {
      const currentStage = d.stage as string
      if (currentStage === 'lost') continue  // lost deals don't count in funnel progression
      const idx = DEAL_FUNNEL_ORDER.indexOf(currentStage)
      if (idx < 0) continue
      // Count for current stage + all prior stages
      for (let i = 0; i <= idx; i++) {
        dealCounts[DEAL_FUNNEL_ORDER[i]]++
      }
    }

    const counts: Record<string, number> = {
      visitor: visitorsCount,
      lead: leadsCount,
      qualified: qualifiedCount,
      converted: convertedCount,
      ...dealCounts,
    }

    const avgDays = await getStageAvgDays()
    const topCount = counts.visitor || 0
    let prev = 0
    return FUNNEL_STAGES.map(stage => {
      const count = counts[stage] ?? 0
      const pct = topCount > 0 ? Math.round(count / topCount * 100) : 100
      const pctStep = prev > 0 ? Math.round(count / prev * 100) : 100
      prev = count || prev
      return { stage, label: STAGE_LABELS[stage] ?? stage, count, pct, pctStep, avgDays: avgDays[stage] ?? null }
    })
  } catch { return [] }
}

export async function getLostReasonsByStage(start?: string, end?: string): Promise<Record<string, { reason: string; count: number }[]>> {
  try {
    const supabase = await createClient()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let qb: any = (supabase.from('deals') as any)
      .select('stage, lost_reason_id, lost_at, pipeline_lost_reasons!lost_reason_id(reason)')
      .is('deleted_at', null)
      .eq('stage', 'lost')
      .not('lost_reason_id', 'is', null)
    if (start) qb = qb.gte('lost_at', start)
    if (end)   qb = qb.lt('lost_at', end)
    const { data } = await qb

    const byStage: Record<string, Record<string, number>> = {}
    for (const r of (data ?? [])) {
      const stage = r.stage as string
      const reason = (r.pipeline_lost_reasons as any)?.reason ?? 'Sin razón'
      if (!byStage[stage]) byStage[stage] = {}
      byStage[stage][reason] = (byStage[stage][reason] ?? 0) + 1
    }

    const result: Record<string, { reason: string; count: number }[]> = {}
    for (const [stage, reasons] of Object.entries(byStage)) {
      result[stage] = Object.entries(reasons)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([reason, count]) => ({ reason, count }))
    }
    return result
  } catch { return {} }
}

export async function getRevenueData(months = 18): Promise<RevenueMonth[]> {
  try {
    const supabase = await createClient()
    const [{ data: actual }, { data: targets }, { data: proj }] = await Promise.all([
      (supabase.from('monthly_revenue') as any).select('year, month, amount_cop, deal_count'),
      (supabase.from('revenue_targets') as any).select('year, month, target_cop'),
      (supabase.from('revenue_projection_view') as any).select('*'),
    ])

    const keys = lastNMonths(months)
    const map = new Map<string, RevenueMonth>()
    keys.forEach(k => map.set(k, { key: k, label: monthLabel(k), actual: null, target: null, projection: null, dealCount: 0 }))

    for (const r of (actual ?? [])) {
      const k = `${r.year}-${String(r.month).padStart(2, '0')}`
      if (map.has(k)) { const e = map.get(k)!; e.actual = r.amount_cop; e.dealCount = r.deal_count ?? 0 }
    }
    for (const r of (targets ?? [])) {
      const k = `${r.year}-${String(r.month).padStart(2, '0')}`
      if (map.has(k)) map.get(k)!.target = r.target_cop
    }
    for (const r of (proj ?? [])) {
      const k = r.month_key ?? r.month ?? ''
      if (map.has(k)) map.get(k)!.projection = r.projected_value ?? r.amount_cop ?? null
    }

    return keys.map(k => map.get(k)!)
  } catch { return [] }
}

export async function getExchangeRate(): Promise<number | null> {
  try {
    const supabase = await createClient()
    const { data } = await (supabase.from('exchange_rates') as any)
      .select('usd_to_cop')
      .order('date', { ascending: false })
      .limit(1)
      .single()
    return (data as any)?.usd_to_cop ?? null
  } catch { return null }
}

export async function getPipelineTotals(exchangeRate: number): Promise<{ totalCop: number; totalUsd: number; weightedCop: number }> {
  try {
    const supabase = await createClient()
    const { data } = await (supabase.from('deals') as any)
      .select('current_value_cop, currency, probability')
      .is('deleted_at', null)
      .not('stage', 'in', '("paid","lost")')
    let totalCop = 0, totalUsd = 0, weightedCop = 0
    for (const r of (data ?? [])) {
      const val = r.current_value_cop ?? 0
      const cur = (r.currency as string) || 'COP'
      const prob = (r.probability as number) ?? 0
      if (cur === 'USD') {
        totalUsd += val
        const cop = Math.round(val * exchangeRate)
        totalCop += cop
        weightedCop += Math.round(cop * prob / 100)
      } else {
        totalCop += val
        totalUsd += Math.round((val / exchangeRate) * 100) / 100
        weightedCop += Math.round(val * prob / 100)
      }
    }
    return { totalCop, totalUsd, weightedCop }
  } catch { return { totalCop: 0, totalUsd: 0, weightedCop: 0 } }
}

export async function getCACData(year: number, month: number): Promise<CACRow[]> {
  try {
    const supabase = await createClient()
    const [{ data: costs }, { data: leads }] = await Promise.all([
      (supabase.from('acquisition_costs') as any).select('channel, amount_cop').eq('year', year).eq('month', month),
      (supabase.from('leads') as any).select('source').is('deleted_at', null)
        .gte('created_at', `${year}-${String(month).padStart(2,'0')}-01`)
        .lt('created_at', month === 12 ? `${year+1}-01-01` : `${year}-${String(month+1).padStart(2,'0')}-01`),
    ])

    const leadsBySource: Record<string, number> = {}
    for (const r of (leads ?? [])) {
      const s = r.source ?? 'direct'
      leadsBySource[s] = (leadsBySource[s] ?? 0) + 1
    }

    const rate = await getExchangeRate()
    const channels = ['google_ads', 'seo', 'referral', 'whatsapp_bot', 'direct', 'social']
    return channels.map(channel => {
      const investment = (costs ?? []).find((c: any) => c.channel === channel)?.amount_cop ?? 0
      const leads = leadsBySource[channel] ?? 0
      const cac = leads > 0 && investment > 0 ? Math.round(investment / leads) : null
      const cacUsd = cac && rate ? Math.round(cac / rate) : null
      return { channel, investment, leads, cac, cacUsd }
    }).filter(r => r.investment > 0 || r.leads > 0)
  } catch { return [] }
}

const DURATION_YEARS: Record<string, number> = {
  '3_months': 0.25, '6_months': 0.5, '1_year': 1, '2_years': 2,
  '3_years': 3, '4_years': 4, '5_years': 5,
}

export async function getLTVData() {
  try {
    const supabase = await createClient()
    const { data: contracts } = await (supabase.from('documents') as any)
      .select(`
        id, contract_value_cop, contract_duration, contract_start_date, contract_end_date,
        deal:deals!deal_id(company:companies!company_id(name))
      `)
      .eq('document_type', 'contract')
      .not('contract_value_cop', 'is', null)

    const rows: ContractRow[] = (contracts ?? []).map((c: any) => {
      const endDate   = c.contract_end_date ? new Date(c.contract_end_date) : null
      const daysToExp = endDate ? Math.floor((endDate.getTime() - Date.now()) / 86_400_000) : null
      return {
        id:          c.id,
        company:     c.deal?.company?.name ?? 'Sin empresa',
        value:       c.contract_value_cop ?? 0,
        duration:    c.contract_duration ?? null,
        startDate:   c.contract_start_date ?? null,
        endDate:     c.contract_end_date   ?? null,
        daysToExpiry: daysToExp,
      }
    })

    const activeContracts = rows.filter(r => r.daysToExpiry === null || r.daysToExpiry > 0)
    const totalAnnualValue = activeContracts.reduce((s, c) => {
      const years = DURATION_YEARS[c.duration ?? ''] ?? 1
      return s + (c.value / years)
    }, 0)
    const arr = Math.round(totalAnnualValue)
    const mrr = Math.round(arr / 12)

    const avgDurationYears = activeContracts.length > 0
      ? activeContracts.reduce((s, c) => s + (DURATION_YEARS[c.duration ?? ''] ?? 1), 0) / activeContracts.length
      : 1
    const arpa = activeContracts.length > 0 ? arr / activeContracts.length : 0
    const ltv  = Math.round(arpa * avgDurationYears)

    return { arr, mrr, ltv, arpa: Math.round(arpa), contracts: rows }
  } catch { return { arr: 0, mrr: 0, ltv: 0, arpa: 0, contracts: [] } }
}

export async function getBotAnalytics(): Promise<{
  stats: BotStats
  funnel: { label: string; count: number }[]
  scoreBuckets: ScoreBucket[]
}> {
  try {
    const supabase = await createClient()

    // Bot stats from whatsapp_conversations
    const { data: convs } = await (supabase.from('whatsapp_conversations') as any)
      .select('qualified, meeting_scheduled, deal_created, lead_id')

    const total            = (convs ?? []).length
    const qualified        = (convs ?? []).filter((c: any) => c.qualified).length
    const meetingScheduled = (convs ?? []).filter((c: any) => c.meeting_scheduled).length
    const dealCreated      = (convs ?? []).filter((c: any) => c.deal_created).length

    // Score distribution from leads with bot activities
    const { data: leads } = await (supabase.from('leads') as any)
      .select('score')
      .is('deleted_at', null)
      .not('score', 'is', null)

    const buckets = [0, 0, 0, 0, 0]
    for (const l of (leads ?? [])) {
      const idx = Math.min(Math.floor((l.score as number) / 20), 4)
      buckets[idx]++
    }

    const scoreTotal = buckets.reduce((a, b) => a + b, 0)
    const scoreLead  = (leads ?? []).filter((l: any) => l.score > 0)
    const avgScore   = scoreLead.length > 0
      ? Math.round(scoreLead.reduce((s: number, l: any) => s + l.score, 0) / scoreLead.length)
      : null

    return {
      stats: { total, qualified, meetingScheduled, dealCreated, avgScore },
      funnel: [
        { label: 'Conversaciones', count: total },
        { label: 'Completadas', count: Math.round(total * 0.7) },
        { label: 'Calificadas', count: qualified },
        { label: 'Reunión agendada', count: meetingScheduled },
        { label: 'Trato creado', count: dealCreated },
      ],
      scoreBuckets: [
        { label: '0–20', count: buckets[0], isHigh: false },
        { label: '21–40', count: buckets[1], isHigh: false },
        { label: '41–60', count: buckets[2], isHigh: false },
        { label: '61–80', count: buckets[3], isHigh: true },
        { label: '81–100', count: buckets[4], isHigh: true },
      ],
    }
  } catch {
    return {
      stats: { total: 0, qualified: 0, meetingScheduled: 0, dealCreated: 0, avgScore: null },
      funnel: [],
      scoreBuckets: [],
    }
  }
}

export async function getDashboardStats() {
  try {
    // Use admin client to bypass RLS for aggregate queries
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let client: any
    try { client = createAdminClient() } catch { client = await createClient() }

    const now        = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString()
    const prevMonthEnd   = monthStart // end of prev month = start of current
    const yearStart  = new Date(now.getFullYear(), 0, 1).toISOString()
    const yearEnd    = new Date(now.getFullYear() + 1, 0, 1).toISOString()
    const ago7d      = new Date(now.getTime() - 6 * 86_400_000).toISOString()

    const [
      leadsThisMonthRes,
      leadsLastMonthRes,
      pipelineDealsRes,
      meetingsThisMonthRes,
      meetingsLastMonthRes,
      wonYearRes,
      lostYearRes,
      leadsYearRes,
      quotedDealsYearRes,
      quotedThisMonthRes,
      quotedLastMonthRes,
      salesThisMonthRes,
      salesLastMonthRes,
      lostValueRes,
      recentDealsRes,
      upcomingMeetingsRes,
      leadsByDayRes,
    ] = await Promise.all([
      (client.from('leads') as any).select('*', { count: 'exact', head: true }).is('deleted_at', null).gte('created_at', monthStart),
      (client.from('leads') as any).select('*', { count: 'exact', head: true }).is('deleted_at', null).gte('created_at', prevMonthStart).lt('created_at', prevMonthEnd),
      (client.from('deals') as any).select('current_value_cop, currency').is('deleted_at', null).not('stage', 'in', '("paid","lost")'),
      (client.from('calendar_events') as any).select('*', { count: 'exact', head: true }).gte('start_time', monthStart).neq('status', 'cancelled'),
      (client.from('calendar_events') as any).select('*', { count: 'exact', head: true }).gte('start_time', prevMonthStart).lt('start_time', prevMonthEnd).neq('status', 'cancelled'),
      // Ganados: entered_at de la etapa 'paid' en el año actual (dedupe por deal)
      (client.from('deal_stage_history_view') as any).select('deal_id').eq('stage', 'paid').gte('entered_at', yearStart).lt('entered_at', yearEnd),
      // Perdidos: deals con stage='lost' y lost_at en el año
      (client.from('deals') as any).select('*', { count: 'exact', head: true }).is('deleted_at', null).eq('stage', 'lost').gte('lost_at', yearStart).lt('lost_at', yearEnd),
      // Leads creados en el año
      (client.from('leads') as any).select('id', { count: 'exact', head: true }).is('deleted_at', null).gte('created_at', yearStart).lt('created_at', yearEnd),
      // Cotizaciones enviadas en el año (distinct deal_ids con lead_id)
      (client.from('quotations') as any).select('deal_id, created_at').gte('created_at', yearStart).lt('created_at', yearEnd),
      // Cotizaciones este mes y mes anterior
      (client.from('quotations') as any).select('deal_id').gte('created_at', monthStart),
      (client.from('quotations') as any).select('deal_id').gte('created_at', prevMonthStart).lt('created_at', prevMonthEnd),
      // Ventas del mes (tratos que entraron a 'paid' este mes)
      (client.from('deal_stage_history_view') as any).select('deal_id').eq('stage', 'paid').gte('entered_at', monthStart),
      (client.from('deal_stage_history_view') as any).select('deal_id').eq('stage', 'paid').gte('entered_at', prevMonthStart).lt('entered_at', prevMonthEnd),
      // Valor de tratos perdidos en el año
      (client.from('deals') as any).select('current_value_cop, currency').is('deleted_at', null).eq('stage', 'lost').gte('lost_at', yearStart).lt('lost_at', yearEnd),
      // Tratos recientes (por última actualización de stage history)
      (client.from('deals') as any).select('id, name, stage, current_value_cop, stage_entered_at, company:companies!company_id(name)').is('deleted_at', null).order('stage_entered_at', { ascending: false }).limit(5),
      (client.from('calendar_events') as any).select('id, title, start_time').gt('start_time', now.toISOString()).neq('status', 'cancelled').order('start_time').limit(3),
      (client.from('leads') as any).select('created_at').is('deleted_at', null).gte('created_at', ago7d),
    ])

    const leadsThisMonth = leadsThisMonthRes.count ?? 0
    const leadsLastMonth = leadsLastMonthRes.count ?? 0
    const pipelineDeals = pipelineDealsRes.data ?? []
    const meetingsThisMonth = meetingsThisMonthRes.count ?? 0
    const meetingsLastMonth = meetingsLastMonthRes.count ?? 0
    const wonThisYear = new Set<string>(
      ((wonYearRes.data ?? []) as Array<{ deal_id: string }>).map(r => r.deal_id).filter(Boolean)
    ).size
    const lostThisYear = lostYearRes.count ?? 0
    const leadsThisYear = leadsYearRes.count ?? 0
    const recentDeals = recentDealsRes.data ?? []
    const upcomingMeetings = upcomingMeetingsRes.data ?? []
    const leadsByDay = leadsByDayRes.data ?? []

    // Cotizaciones este mes / anterior
    const quotedThisMonth = new Set(((quotedThisMonthRes.data ?? []) as { deal_id: string }[]).map(r => r.deal_id)).size
    const quotedLastMonth = new Set(((quotedLastMonthRes.data ?? []) as { deal_id: string }[]).map(r => r.deal_id)).size

    // Ventas del mes (valor COP de tratos ganados)
    const salesThisMonthIds = new Set(((salesThisMonthRes.data ?? []) as { deal_id: string }[]).map(r => r.deal_id))
    const salesLastMonthIds = new Set(((salesLastMonthRes.data ?? []) as { deal_id: string }[]).map(r => r.deal_id))

    // Valor perdido
    const lostDeals = (lostValueRes.data ?? []) as { current_value_cop: number; currency: string }[]

    // Calculate pipeline total converting USD deals to COP using today's rate
    const rate = await getExchangeRate() ?? 4200
    let pipelineTotal = 0
    for (const d of pipelineDeals as any[]) {
      const val = d.current_value_cop ?? 0
      const cur = (d.currency as string) || 'COP'
      pipelineTotal += cur === 'USD' ? Math.round(val * rate) : val
    }

    // Cotizaciones enviadas en el año = conteo de deals únicos con cotización en el año
    const quotedDealIds = new Set<string>(
      ((quotedDealsYearRes.data ?? []) as Array<{ deal_id: string }>).map(q => q.deal_id).filter(Boolean)
    )
    const quotationsSentCount = quotedDealIds.size

    // Ventas del mes: buscar valor COP de los tratos que entraron a paid
    let salesThisMonthCop = 0, salesLastMonthCop = 0
    if (salesThisMonthIds.size > 0 || salesLastMonthIds.size > 0) {
      const allSaleIds = [...new Set([...salesThisMonthIds, ...salesLastMonthIds])]
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: saleDeals } = await (client.from('deals') as any)
        .select('id, current_value_cop, currency')
        .in('id', allSaleIds)
      for (const d of ((saleDeals ?? []) as any[])) {
        const cop = (d.currency === 'USD') ? Math.round((d.current_value_cop ?? 0) * rate) : (d.current_value_cop ?? 0)
        if (salesThisMonthIds.has(d.id)) salesThisMonthCop += cop
        if (salesLastMonthIds.has(d.id)) salesLastMonthCop += cop
      }
    }

    // Valor perdido en el año
    let lostValueCop = 0
    for (const d of lostDeals) {
      lostValueCop += d.currency === 'USD' ? Math.round((d.current_value_cop ?? 0) * rate) : (d.current_value_cop ?? 0)
    }

    // Leads → cotización: cuántos de esos deals tienen lead_id
    let leadsQuotedCount = 0
    if (quotedDealIds.size > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: dealLeads } = await (client.from('deals') as any)
        .select('lead_id')
        .in('id', Array.from(quotedDealIds))
      const leadSet = new Set<string>(((dealLeads ?? []) as Array<{ lead_id: string | null }>)
        .map(d => d.lead_id)
        .filter((x): x is string => !!x))
      leadsQuotedCount = leadSet.size
    }

    // Tasa de cierre = ganados este año / cotizaciones enviadas este año
    const closeRate = quotationsSentCount > 0 ? Math.round((wonThisYear / quotationsSentCount) * 100) : 0
    // Tasa de conversión a cotización = leads con cotización / leads del año
    const leadToQuoteRate = leadsThisYear > 0 ? Math.round((leadsQuotedCount / leadsThisYear) * 100) : 0

    // Leads per day (last 7 days) — group by Bogota-local date (YYYY-MM-DD)
    // Using en-CA format which gives YYYY-MM-DD naturally
    const bogotaDateKey = (d: Date) => new Intl.DateTimeFormat('en-CA', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      timeZone: 'America/Bogota',
    }).format(d)

    const dayMap: Record<string, number> = {}
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86_400_000)
      dayMap[bogotaDateKey(d)] = 0
    }
    for (const l of (leadsByDay ?? [])) {
      const k = bogotaDateKey(new Date(l.created_at as string))
      if (dayMap[k] !== undefined) dayMap[k]++
    }

    return {
      leadsThisMonth, leadsLastMonth,
      pipelineTotal,
      meetingsThisMonth, meetingsLastMonth,
      closeRate,
      wonThisYear, lostThisYear,
      quotationsSentCount,
      quotedThisMonth, quotedLastMonth,
      salesThisMonthCop, salesLastMonthCop,
      lostValueCop,
      currentYear: now.getFullYear(),
      recentDeals:      (recentDeals ?? []) as any[],
      upcomingMeetings: (upcomingMeetings ?? []) as any[],
      leadsPerDay:      Object.entries(dayMap).map(([date, count]) => ({
        label: new Intl.DateTimeFormat('es-CO', { weekday: 'short', timeZone: 'America/Bogota' }).format(new Date(date + 'T12:00:00')),
        count,
      })),
    }
  } catch {
    return {
      leadsThisMonth: 0, leadsLastMonth: 0,
      pipelineTotal: 0,
      meetingsThisMonth: 0, meetingsLastMonth: 0,
      closeRate: 0,
      wonThisYear: 0, lostThisYear: 0,
      quotationsSentCount: 0,
      quotedThisMonth: 0, quotedLastMonth: 0,
      salesThisMonthCop: 0, salesLastMonthCop: 0,
      lostValueCop: 0,
      currentYear: new Date().getFullYear(),
      recentDeals: [], upcomingMeetings: [], leadsPerDay: [],
    }
  }
}
