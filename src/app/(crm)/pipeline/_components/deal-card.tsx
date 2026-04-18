'use client'

import { useRouter } from 'next/navigation'
import { Avatar } from '@/components/ui/avatar'
import { STAGE_AVG_DAYS } from '@/lib/pipeline/types'
import type { DealCard } from '@/lib/pipeline/types'
import { Calendar, AlertCircle } from 'lucide-react'

interface Props {
  deal: DealCard
  isDragging?: boolean
  exchangeRate?: number
}

function daysInStage(enteredAt: string): number {
  return Math.floor((Date.now() - new Date(enteredAt).getTime()) / 86_400_000)
}

function stageAlertColor(stage: string, days: number): 'green' | 'amber' | 'red' | null {
  const avg = STAGE_AVG_DAYS[stage]
  if (!avg) return null
  if (days > avg * 1.5) return 'red'
  if (days > avg * 1.2) return 'amber'
  return 'green'
}

const ALERT_STYLES = {
  green: 'text-green-500',
  amber: 'text-amber-400',
  red:   'text-red-400',
}

export function DealCardComponent({ deal, isDragging, exchangeRate = 4200 }: Props) {
  const router = useRouter()
  const days   = daysInStage(deal.stage_entered_at)
  const alert  = stageAlertColor(deal.stage, days)

  return (
    <div
      onClick={() => router.push(`/pipeline/${deal.id}`)}
      className={`bg-white rounded-xl border px-3 py-3 cursor-pointer transition-shadow select-none
        ${isDragging
          ? 'shadow-lg border-violet-300 rotate-1'
          : 'border-gray-200 hover:border-violet-200 hover:shadow-sm'}`}
    >
      {/* Name */}
      <p className="text-xs font-semibold text-gray-800 leading-snug line-clamp-2 mb-2">
        {deal.name}
      </p>

      {/* Company */}
      {deal.company && (
        <div className="flex items-center gap-1.5 mb-2.5">
          <Avatar name={deal.company.name} imageUrl={deal.company.logo_url} size="sm" square />
          <span className="text-[10px] text-gray-500 truncate">{deal.company.name}</span>
        </div>
      )}

      {/* Value */}
      {deal.current_value_cop != null && deal.current_value_cop > 0 && (() => {
        const val = deal.current_value_cop
        const cur = (deal.currency || 'COP') as 'COP' | 'USD'
        const primary = cur === 'USD'
          ? `USD ${val.toLocaleString('en-US')}`
          : `$ ${val.toLocaleString('es-CO')}`
        const secondary = cur === 'USD'
          ? `COP ${Math.round(val * exchangeRate).toLocaleString('es-CO')}`
          : `USD ${Math.round(val / exchangeRate).toLocaleString('en-US')}`
        return (
          <div className="mb-2.5">
            <p className="text-xs font-bold text-gray-900">{primary}</p>
            <p className="text-[9px] text-gray-400">≈ {secondary}</p>
          </div>
        )
      })()}

      {/* Stacked footer: dates row ABOVE, assignee row BELOW */}
      <div className="pt-2 border-t border-gray-100 flex flex-col gap-2">
        {/* Row 1: days + expected close */}
        <div className="flex items-center gap-2">
          <span className={`flex items-center gap-0.5 text-[10px] font-medium ${alert ? ALERT_STYLES[alert] : 'text-gray-400'}`}>
            {alert && alert !== 'green' && <AlertCircle className="w-2.5 h-2.5" />}
            {days}d
          </span>
          {deal.expected_close_date && (
            <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
              <Calendar className="w-2.5 h-2.5" />
              {new Date(deal.expected_close_date).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' })}
            </span>
          )}
        </div>

        {/* Row 2: assignee */}
        {deal.assignee && (
          <div className="flex items-center gap-1.5 min-w-0">
            <Avatar name={deal.assignee.full_name} imageUrl={deal.assignee.avatar_url} size="sm" />
            <span className="text-[10px] text-gray-600 truncate">{deal.assignee.full_name}</span>
          </div>
        )}
      </div>
    </div>
  )
}
