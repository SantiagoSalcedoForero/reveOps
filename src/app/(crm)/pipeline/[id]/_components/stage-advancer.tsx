'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { moveToStage } from '@/lib/pipeline/actions'
import { STAGE_LABELS, nextStage } from '@/lib/pipeline/types'
import type { DealStage } from '@/lib/pipeline/types'
import { LostReasonModal } from '../../_components/lost-reason-modal'
import { ChevronRight, AlertTriangle } from 'lucide-react'

interface LostReason { id: string; reason: string; stage: string }
interface Competitor { id: string; name: string }

interface Props {
  dealId: string
  currentStage: DealStage
  lostReasons: LostReason[]
  competitors: Competitor[]
  dealType?: string | null
  subscriptionStartDate?: string | null
}

export function StageAdvancer({ dealId, currentStage, lostReasons, competitors, dealType, subscriptionStartDate }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirming, setConfirming] = useState(false)
  const [showLostModal, setShowLostModal] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [subStartDraft, setSubStartDraft] = useState(subscriptionStartDate ?? new Date().toISOString().slice(0, 10))
  const next = nextStage(currentStage)
  const willMoveToPaid = next === 'paid'
  const isSubscription = dealType === 'subscription'

  function handleAdvance() {
    if (!next) return
    setConfirming(false)
    const startDate = willMoveToPaid && isSubscription ? subStartDraft : null
    startTransition(async () => {
      try {
        await moveToStage(dealId, next, null, null, null, null, startDate)
        setError(null)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  function handleLostConfirm(data: { reasonId: string; notes: string; competitorId: string | null; competitorPrice: number | null; lostAt: string }) {
    setShowLostModal(false)
    startTransition(async () => {
      try {
        await moveToStage(dealId, 'lost', data.reasonId || null, data.notes || null, data.competitorId, data.competitorPrice, null, data.lostAt)
        setError(null)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-[10px] text-red-500">{error}</p>}

      <div className="flex gap-2">
        {/* Advance button */}
        {next && currentStage !== 'paid' && currentStage !== 'lost' && (
          confirming ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-600">¿Avanzar a <strong>{STAGE_LABELS[next]}</strong>?</span>
                {willMoveToPaid && isSubscription && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
                    Inicio suscripción:
                    <input type="date" value={subStartDraft}
                      onChange={e => setSubStartDraft(e.target.value)}
                      className="text-xs px-2 py-1 border border-gray-200 rounded-md text-gray-900" />
                  </label>
                )}
                <button onClick={handleAdvance} disabled={isPending}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
                  {isPending ? 'Avanzando...' : 'Confirmar'}
                </button>
                <button onClick={() => setConfirming(false)} className="px-2 py-1.5 text-xs text-gray-500 hover:text-gray-700">
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirming(true)} disabled={isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors">
              <ChevronRight className="w-3.5 h-3.5" />
              Avanzar a {STAGE_LABELS[next]}
            </button>
          )
        )}

        {/* Mark as lost */}
        {currentStage !== 'paid' && currentStage !== 'lost' && (
          <button onClick={() => setShowLostModal(true)} disabled={isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-500 hover:bg-red-50 text-xs font-medium rounded-lg transition-colors">
            <AlertTriangle className="w-3.5 h-3.5" />
            Marcar como perdido
          </button>
        )}
      </div>

      {showLostModal && (
        <LostReasonModal
          fromStage={currentStage}
          reasons={lostReasons}
          competitors={competitors}
          onConfirm={handleLostConfirm}
          onCancel={() => setShowLostModal(false)}
        />
      )}
    </div>
  )
}
