import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getExchangeRate } from '@/lib/exchange-rate'
import { KanbanBoard } from './_components/kanban-board'
import { formatCOP } from '@/lib/utils/time'
import { ACTIVE_STAGES } from '@/lib/pipeline/types'
import type { DealCard, DealStage } from '@/lib/pipeline/types'
import { Plus } from 'lucide-react'

export default async function PipelinePage() {
  const supabase = await createClient()

  const { data: dealsRaw } = await supabase
    .from('deals')
    .select(`
      id, name, stage, stage_entered_at, current_value_cop, currency, expected_close_date,
      company:companies!company_id(id, name, logo_url),
      assignee:profiles!assigned_to(id, full_name, avatar_url)
    `)
    .is('deleted_at', null)
    .order('stage_entered_at', { ascending: true })

  const { data: lostReasonsRaw } = await supabase
    .from('pipeline_lost_reasons')
    .select('id, reason, stage')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  const deals = (dealsRaw ?? []) as unknown as DealCard[]
  const lostReasons = (lostReasonsRaw ?? []) as { id: string; reason: string; stage: string }[]

  // Competitors for lost modal
  const { data: competitorsRaw } = await supabase
    .from('competitors')
    .select('id, name')
    .order('name')
  const competitors = (competitorsRaw ?? []) as { id: string; name: string }[]

  // Group by stage
  const grouped = Object.fromEntries(
    ACTIVE_STAGES.map(s => [s, deals.filter(d => d.stage === s)])
  ) as Record<DealStage, DealCard[]>

  const rate = await getExchangeRate()
  const activeDeals = deals.filter(d => d.stage !== 'paid' && d.stage !== 'lost')

  // Calculate pipeline totals in both currencies
  let totalCOP = 0
  let totalUSD = 0
  for (const d of activeDeals) {
    const val = d.current_value_cop ?? 0
    const cur = (d.currency as string) || 'COP'
    if (cur === 'USD') {
      totalUSD += val
      totalCOP += Math.round(val * rate)
    } else {
      totalCOP += val
      totalUSD += Math.round((val / rate) * 100) / 100
    }
  }

  const fmtCOP = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n)
  const fmtUSD = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Pipeline</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {activeDeals.length} tratos activos
            {totalCOP > 0 && (
              <span className="ml-1.5">
                <span className="font-semibold text-gray-700">{fmtCOP(totalCOP)}</span>
                <span className="text-gray-400 ml-1">≈ {fmtUSD(totalUSD)}</span>
              </span>
            )}
          </p>
        </div>
        <Link
          href="/pipeline/new"
          className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo trato
        </Link>
      </div>

      {/* Kanban */}
      <div className="flex-1 overflow-x-auto p-5">
        <KanbanBoard initial={grouped} lostReasons={lostReasons} competitors={competitors} exchangeRate={rate} />
      </div>
    </div>
  )
}
