'use client'

import type { FunnelStage } from '@/lib/analytics/queries'

interface Props {
  stages:      FunnelStage[]
  lostReasons: Record<string, { reason: string; count: number }[]>
}

const COLORS = ['#7c3aed','#6d28d9','#5b21b6','#4c1d95','#1e40af','#1d4ed8','#2563eb','#0891b2','#0d9488','#059669','#10b981']

function FunnelBars({ stages }: { stages: FunnelStage[] }) {
  if (!stages.length || stages.every(s => s.count === 0)) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <p className="text-xs text-gray-400">Sin datos de funnel</p>
      </div>
    )
  }

  const maxCount = Math.max(...stages.map(s => s.count), 1)

  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center gap-3 pb-1 border-b border-gray-100">
        <span className="text-[9px] font-semibold text-gray-400 uppercase w-6 text-right shrink-0">#</span>
        <span className="flex-1 min-w-0 text-[9px] font-semibold text-gray-400 uppercase">Etapa</span>
        <span className="text-[9px] font-semibold text-gray-400 uppercase w-12 text-right shrink-0" title="% vs visitantes (global)">Global</span>
        <span className="text-[9px] font-semibold text-gray-400 uppercase w-12 text-right shrink-0" title="% vs etapa anterior">Paso</span>
      </div>

      {stages.map((stage, i) => {
        const pct = Math.max(8, (stage.count / maxCount) * 100)
        const color = COLORS[i] ?? '#9ca3af'
        return (
          <div key={stage.stage} className="flex items-center gap-3">
            {/* Count */}
            <span className="text-xs font-bold text-gray-700 w-6 text-right shrink-0">{stage.count}</span>

            {/* Bar */}
            <div className="flex-1 min-w-0">
              <div
                className="h-8 rounded-lg flex items-center justify-center transition-all"
                style={{ width: `${pct}%`, backgroundColor: color, minWidth: '60px' }}
              >
                <span className="text-[10px] font-semibold text-white truncate px-2">{stage.label}</span>
              </div>
            </div>

            {/* Global % (vs visitors) */}
            <span className="text-[10px] font-semibold text-gray-600 w-12 text-right shrink-0">
              {stage.pct}%
            </span>

            {/* Step % (vs previous stage) */}
            <span className="text-[10px] text-gray-400 w-12 text-right shrink-0">
              {i > 0 ? `${stage.pctStep}%` : '—'}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function LostReasonsTable({ lostReasons }: { lostReasons: Record<string, { reason: string; count: number }[]> }) {
  const entries = Object.entries(lostReasons).filter(([, reasons]) => reasons.length > 0)
  if (!entries.length) return null

  const STAGE_LABELS: Record<string, string> = {
    quotation: 'Cotización', client_analysis: 'Análisis cliente', poc: 'POC',
    selected: 'Elegido', vendor_creation: 'Creación proveedor', signing: 'Firma',
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 mt-5">
      <p className="text-xs font-semibold text-gray-700 mb-4">Top razones de pérdida por etapa</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.map(([stage, reasons]) => {
          const total = reasons.reduce((s, r) => s + r.count, 0)
          return (
            <div key={stage}>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                {STAGE_LABELS[stage] ?? stage}
              </p>
              <ul className="space-y-1.5">
                {reasons.map(r => (
                  <li key={r.reason} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-700 truncate">{r.reason}</span>
                        <span className="text-[10px] text-gray-400 ml-2 shrink-0">{r.count}</span>
                      </div>
                      <div className="h-1 bg-gray-100 rounded-full mt-0.5 overflow-hidden">
                        <div className="h-full bg-red-400 rounded-full"
                          style={{ width: `${total > 0 ? Math.round(r.count / total * 100) : 0}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function FunnelChart({ stages, lostReasons }: Props) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <p className="text-xs font-semibold text-gray-700 mb-4">Funnel completo</p>
        <FunnelBars stages={stages} />
      </div>
      <LostReasonsTable lostReasons={lostReasons} />
    </div>
  )
}
