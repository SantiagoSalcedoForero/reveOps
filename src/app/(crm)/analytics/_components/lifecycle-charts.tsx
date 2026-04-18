'use client'

// ─── Pipeline Stage Timeline ──────────────────────────────────────────────────

const PIPELINE_STAGES = ['quotation', 'client_analysis', 'poc', 'selected', 'vendor_creation', 'signing'] as const

const STAGE_SHORT: Record<string, string> = {
  quotation:       'Cotización',
  client_analysis: 'Análisis',
  poc:             'POC',
  selected:        'Elegido',
  vendor_creation: 'Proveedor',
  signing:         'Firma',
}

const STAGE_AVG_META: Record<string, number> = {
  quotation: 10, client_analysis: 12, poc: 18, selected: 5, vendor_creation: 20, signing: 15,
}

function LifecycleTimeline({ stageAvgDays }: { stageAvgDays: Record<string, number> }) {
  const hasData = PIPELINE_STAGES.some(s => stageAvgDays[s])
  if (!hasData) {
    return <p className="text-xs text-gray-400 text-center py-8">Sin datos suficientes para el timeline</p>
  }
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2">
      {PIPELINE_STAGES.map((stage, i) => {
        const avg = stageAvgDays[stage] ?? null
        const meta = STAGE_AVG_META[stage] ?? null
        const hasValue = avg !== null
        const color = !hasValue ? 'text-gray-400' :
          meta && avg > meta * 1.5 ? 'text-red-500' :
          meta && avg > meta * 1.2 ? 'text-amber-500' : 'text-emerald-600'
        return (
          <div key={stage} className="flex items-center gap-2 shrink-0">
            <div className="border border-gray-200 rounded-lg px-3 py-2.5 text-center min-w-[90px]">
              <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">
                {STAGE_SHORT[stage] ?? stage}
              </p>
              <p className={`text-lg font-bold leading-none ${color}`}>
                {hasValue ? avg : '—'}<span className="text-[10px] font-normal">d</span>
              </p>
              {meta && <p className="text-[9px] text-gray-300 mt-0.5">meta: {meta}d</p>}
            </div>
            {i < PIPELINE_STAGES.length - 1 && (
              <svg className="w-3 h-3 text-gray-300 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  stageAvgDays:   Record<string, number>
  salesCycle:     { avgDays: number | null; count: number }
  paymentCycle:   { avgDays: number | null; count: number }
  period?:        { start: string; end: string; label: string }
}

export function LifecycleCharts({ stageAvgDays, salesCycle, paymentCycle }: Props) {
  return (
    <div className="space-y-5">
      {/* Stage lifecycle — PRIMERO */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-3">Ciclo Lead → Sí — promedio de días por etapa</p>
        <p className="text-[10px] text-gray-400 mb-3">Solo promedia etapas por las que pasó cada trato (las vacías no cuentan como 0)</p>
        <LifecycleTimeline stageAvgDays={stageAvgDays} />
      </div>

      {/* KPIs de ciclo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <p className="text-[10px] uppercase tracking-wide text-gray-600 font-semibold">Ciclo de venta promedio</p>
          <p className="text-3xl font-bold text-violet-600 leading-tight mt-0.5">
            {salesCycle.avgDays != null ? `${salesCycle.avgDays}d` : '—'}
          </p>
          <p className="text-[10px] text-gray-500 mt-0.5">
            Lead → Elegido proveedor · {salesCycle.count} {salesCycle.count === 1 ? 'trato' : 'tratos'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <p className="text-[10px] uppercase tracking-wide text-gray-600 font-semibold">Ciclo de pago promedio</p>
          <p className="text-3xl font-bold text-emerald-600 leading-tight mt-0.5">
            {paymentCycle.avgDays != null ? `${paymentCycle.avgDays}d` : '—'}
          </p>
          <p className="text-[10px] text-gray-500 mt-0.5">
            Lead → Pago recibido · {paymentCycle.count} {paymentCycle.count === 1 ? 'trato' : 'tratos'}
          </p>
        </div>
      </div>
    </div>
  )
}
