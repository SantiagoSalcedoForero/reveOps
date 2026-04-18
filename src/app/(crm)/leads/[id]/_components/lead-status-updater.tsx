'use client'

import { useTransition, useState, useEffect } from 'react'
import { ChevronDown, CheckCircle2, XCircle } from 'lucide-react'
import { updateLeadStatus } from '@/lib/leads/actions'
import { STATUS_LABELS, STATUS_STYLES, ALLOWED_TRANSITIONS } from '@/lib/leads/types'
import type { LeadStatus } from '@/lib/leads/types'

interface Props {
  leadId: string
  currentStatus: LeadStatus
}

interface Toast {
  message: string
  ok: boolean
}

export function LeadStatusUpdater({ leadId, currentStatus }: Props) {
  const [isPending, startTransition] = useTransition()
  const [toast, setToast] = useState<Toast | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] ?? []
  const noTransitions = allowedNext.length === 0

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newStatus = e.target.value as LeadStatus
    if (newStatus === currentStatus) return
    startTransition(async () => {
      try {
        await updateLeadStatus(leadId, newStatus)
        setToast({ message: 'Estado actualizado', ok: true })
      } catch {
        setToast({ message: 'Error al actualizar el estado', ok: false })
      }
    })
  }

  return (
    <>
      <div className="relative inline-flex items-center">
        <select
          value={currentStatus}
          onChange={handleChange}
          disabled={isPending || noTransitions}
          className={`
            appearance-none pl-2.5 pr-7 py-1 rounded-full text-xs font-medium
            border-0 outline-none cursor-pointer transition-opacity
            ${STATUS_STYLES[currentStatus]}
            ${isPending || noTransitions ? 'opacity-70 cursor-not-allowed' : ''}
          `}
        >
          <option value={currentStatus}>{STATUS_LABELS[currentStatus]}</option>
          {allowedNext.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        {!noTransitions && (
          <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none opacity-60" />
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium text-white transition-all ${
            toast.ok ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {toast.ok
            ? <CheckCircle2 className="w-4 h-4 shrink-0" />
            : <XCircle className="w-4 h-4 shrink-0" />
          }
          {toast.message}
        </div>
      )}
    </>
  )
}
