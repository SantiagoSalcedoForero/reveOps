'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateDealMeta } from '@/lib/pipeline/actions'
import { Calendar, Check } from 'lucide-react'

function toLocalInputValue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function DealCreatedAtEditor({ dealId, createdAt }: { dealId: string; createdAt: string | null }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(toLocalInputValue(createdAt))
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)

  function commit() {
    const iso = draft && !Number.isNaN(Date.parse(draft)) ? new Date(draft).toISOString() : null
    startTransition(async () => {
      try {
        await updateDealMeta(dealId, { created_at: iso })
        setEditing(false)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
        router.refresh()
      } catch {
        // keep editing so user sees they can retry
      }
    })
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          autoFocus
          type="datetime-local"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit() } if (e.key === 'Escape') setEditing(false) }}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none focus:border-violet-500 text-gray-900"
        />
        <button onClick={commit} disabled={isPending}
          className="px-2 py-1 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-md">
          {isPending ? '…' : 'OK'}
        </button>
        <button onClick={() => { setDraft(toLocalInputValue(createdAt)); setEditing(false) }}
          className="px-1.5 py-1 text-xs text-gray-500 hover:text-gray-700">
          ✕
        </button>
      </div>
    )
  }

  return (
    <button onClick={() => setEditing(true)}
      title="Clic para editar la fecha de creación"
      className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-violet-600 hover:bg-violet-50 px-1.5 py-0.5 rounded-md transition-colors">
      <Calendar className="w-3 h-3" />
      {createdAt
        ? new Date(createdAt).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' })
        : 'Sin fecha'}
      {saved && <Check className="w-3 h-3 text-green-500" />}
    </button>
  )
}
