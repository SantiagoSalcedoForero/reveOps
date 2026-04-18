'use client'

import { useCallback, useState, useTransition } from 'react'
import {
  DragDropContext, Droppable, Draggable,
  type DropResult,
} from '@hello-pangea/dnd'
import { DealCardComponent } from './deal-card'
import { LostReasonModal } from './lost-reason-modal'
import { moveToStage } from '@/lib/pipeline/actions'
import { ACTIVE_STAGES, STAGE_LABELS } from '@/lib/pipeline/types'
import { formatCOP } from '@/lib/utils/time'
import type { DealCard, DealStage } from '@/lib/pipeline/types'

interface LostReason { id: string; reason: string; stage: string }
interface Competitor { id: string; name: string }

interface Props {
  initial: Record<DealStage, DealCard[]>
  lostReasons: LostReason[]
  competitors: Competitor[]
  exchangeRate: number
}

type Columns = Record<DealStage, DealCard[]>

export function KanbanBoard({ initial, lostReasons, competitors, exchangeRate }: Props) {
  const [columns, setColumns] = useState<Columns>(initial)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // When dragging to 'lost' we need the modal
  const [pendingMove, setPendingMove] = useState<{
    dealId: string
    fromStage: DealStage
    snapshot: Columns
  } | null>(null)

  const onDragEnd = useCallback((result: DropResult) => {
    const { source, destination, draggableId } = result
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return

    const fromStage = source.droppableId      as DealStage
    const toStage   = destination.droppableId as DealStage

    // Take snapshot before mutation (for rollback)
    const snapshot: Columns = { ...Object.fromEntries(
      Object.entries(columns).map(([k, v]) => [k, [...v]])
    ) } as Columns

    // Optimistic update
    const sourceCopy = [...columns[fromStage]]
    const [moved]    = sourceCopy.splice(source.index, 1)
    const destCopy   = [...columns[toStage]]
    destCopy.splice(destination.index, 0, { ...moved, stage: toStage, stage_entered_at: new Date().toISOString() })
    setColumns(prev => ({ ...prev, [fromStage]: sourceCopy, [toStage]: destCopy }))

    if (toStage === 'lost') {
      // Pause and ask for reason
      setPendingMove({ dealId: draggableId, fromStage, snapshot })
      return
    }

    startTransition(async () => {
      try {
        await moveToStage(draggableId, toStage)
        setError(null)
      } catch (e) {
        // Rollback
        setColumns(snapshot)
        setError(e instanceof Error ? e.message : 'Error al mover el trato')
      }
    })
  }, [columns])

  function handleLostConfirm(data: { reasonId: string; notes: string; competitorId: string | null; competitorPrice: number | null; lostAt: string }) {
    if (!pendingMove) return
    const { dealId, snapshot } = pendingMove
    setPendingMove(null)

    startTransition(async () => {
      try {
        await moveToStage(dealId, 'lost', data.reasonId || null, data.notes || null, data.competitorId, data.competitorPrice, null, data.lostAt)
        setError(null)
      } catch (e) {
        setColumns(snapshot)
        setError(e instanceof Error ? e.message : 'Error al marcar como perdido')
      }
    })
  }

  function handleLostCancel() {
    if (pendingMove) {
      setColumns(pendingMove.snapshot)
      setPendingMove(null)
    }
  }

  function columnValue(deals: DealCard[]) {
    const total = deals.reduce((s, d) => s + (d.current_value_cop ?? 0), 0)
    return total > 0 ? formatCOP(total) : null
  }

  return (
    <>
      {error && (
        <div className="mx-5 mb-2 px-3 py-2 bg-red-50 border border-red-100 rounded-lg text-xs text-red-600">
          {error}
        </div>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 min-w-max">
          {ACTIVE_STAGES.map(stage => {
            const deals = columns[stage] ?? []
            const isPaid = stage === 'paid'
            const isLost = stage === 'lost'
            return (
              <div key={stage} className="w-60 flex flex-col">
                {/* Column header */}
                <div className={`flex items-center justify-between px-2 py-2 rounded-t-xl border-t border-x
                  ${isPaid ? 'bg-green-50/60 border-green-100' : isLost ? 'bg-red-50/60 border-red-100' : 'bg-gray-50/80 border-gray-200'}`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wide truncate">
                      {STAGE_LABELS[stage]}
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full
                      ${isPaid ? 'bg-green-100 text-green-700' : isLost ? 'bg-red-100 text-red-600' : 'bg-gray-200 text-gray-500'}`}>
                      {deals.length}
                    </span>
                  </div>
                  {columnValue(deals) && (
                    <span className="text-[9px] font-semibold text-gray-500 shrink-0 ml-1">
                      {columnValue(deals)}
                    </span>
                  )}
                </div>

                {/* Droppable */}
                <Droppable droppableId={stage}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 min-h-[120px] p-2 rounded-b-xl border border-t-0 space-y-2 transition-colors
                        ${isPaid ? 'border-green-100 bg-green-50/30' : isLost ? 'border-red-100 bg-red-50/30' : 'border-gray-200'}
                        ${snapshot.isDraggingOver ? 'bg-violet-50/40' : ''}`}
                    >
                      {deals.map((deal, index) => (
                        <Draggable key={deal.id} draggableId={deal.id} index={index}>
                          {(prov, snap) => (
                            <div
                              ref={prov.innerRef}
                              {...prov.draggableProps}
                              {...prov.dragHandleProps}
                            >
                              <DealCardComponent deal={deal} isDragging={snap.isDragging} exchangeRate={exchangeRate} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </DragDropContext>

      {pendingMove && (
        <LostReasonModal
          fromStage={pendingMove.fromStage}
          reasons={lostReasons}
          competitors={competitors}
          onConfirm={handleLostConfirm}
          onCancel={handleLostCancel}
        />
      )}
    </>
  )
}
