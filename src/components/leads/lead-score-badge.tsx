import type { LeadClassification } from '@/lib/leads/lead-scoring'

const CONFIG: Record<LeadClassification, { label: string; icon: string; classes: string }> = {
  VIP:          { label: 'VIP',          icon: '🔥', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  CALIFICADO:   { label: 'Calificado',   icon: '⭐', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
  TIBIO:        { label: 'Tibio',        icon: '⚠️', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  NO_CALIFICA:  { label: 'No califica',  icon: '❌', classes: 'bg-gray-50 text-gray-500 border-gray-200' },
}

export function LeadScoreBadge({
  score,
  classification,
  showScore = true,
}: {
  score: number
  classification: LeadClassification
  showScore?: boolean
}) {
  const cfg = CONFIG[classification]

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${cfg.classes}`}>
      <span>{cfg.icon}</span>
      <span>{cfg.label}</span>
      {showScore && <span className="opacity-70">· {score}/15</span>}
    </span>
  )
}
