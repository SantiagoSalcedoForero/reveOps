'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateStageHistoryDate } from '@/lib/pipeline/actions'
import { formatDate } from '@/lib/utils/time'

function toLocalInputValue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function StageHistoryDateEditor({
  dealId, historyId, stage, value, field, isCurrent,
}: {
  dealId: string
  historyId: string | null
  stage: string
  value: string | null
  field: 'entered_at' | 'exited_at'
  isCurrent?: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(toLocalInputValue(value))
  const [isPending, startTransition] = useTransition()

  // No permitir editar "salida" si la etapa es la actual (no tiene sentido cerrarla así)
  const isDisabled = field === 'exited_at' && (isCurrent || value === null)

  function commit() {
    if (!draft) { setEditing(false); return }
    startTransition(async () => {
      try {
        await updateStageHistoryDate(dealId, historyId, stage, field, draft)
        setEditing(false)
        router.refresh()
      } catch {
        // mantener editing para reintento
      }
    })
  }

  if (isDisabled) {
    return <span className="text-violet-500">Actual</span>
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          autoFocus
          type="datetime-local"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit() } if (e.key === 'Escape') setEditing(false) }}
          className="text-[11px] px-1.5 py-0.5 border border-violet-300 rounded-md outline-none focus:border-violet-500 text-gray-900"
        />
        <button onClick={commit} disabled={isPending}
          className="px-1.5 py-0.5 text-[10px] font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-md">
          {isPending ? '…' : 'OK'}
        </button>
        <button onClick={() => { setDraft(toLocalInputValue(value)); setEditing(false) }}
          className="px-1 py-0.5 text-[11px] text-gray-400 hover:text-gray-600">✕</button>
      </div>
    )
  }

  return (
    <button onClick={() => setEditing(true)}
      title="Clic para editar"
      className="text-gray-500 hover:text-violet-600 hover:bg-violet-50 px-1.5 py-0.5 -mx-1 rounded transition-colors">
      {value ? formatDate(value) : '—'}
    </button>
  )
}

// Compatibilidad con el nombre anterior
export function StageEntryEditor(props: {
  dealId: string; historyId: string | null; stage: string; enteredAt: string | null
}) {
  return (
    <StageHistoryDateEditor
      dealId={props.dealId}
      historyId={props.historyId}
      stage={props.stage}
      value={props.enteredAt}
      field="entered_at"
    />
  )
}
