'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Calendar, ExternalLink, Video, ChevronDown } from 'lucide-react'
import { formatDateTime } from '@/lib/utils/time'
import { createClient } from '@/lib/supabase/client'

interface Meeting {
  id: string
  title: string | null
  start_time: string
  end_time: string | null
  meet_link: string | null
  status: string | null
  google_event_id: string | null
  outcome: string | null
  outcome_notes: string | null
}

const OUTCOMES: { value: string; label: string; color: string }[] = [
  { value: 'completed',           label: 'Cita realizada',                   color: 'bg-emerald-50 text-emerald-700' },
  { value: 'rejected_by_verifty', label: 'Rechazada por Verifty',           color: 'bg-amber-50 text-amber-700' },
  { value: 'rejected_by_lead',    label: 'Rechazada por el lead/contacto',  color: 'bg-red-50 text-red-600' },
  { value: 'no_show',             label: 'No se presentó',                   color: 'bg-gray-100 text-gray-600' },
]

export function MeetingsCard({ meetings }: { meetings: Meeting[] }) {
  const now = Date.now()
  const upcoming = meetings
    .filter(m => new Date(m.start_time).getTime() >= now && !m.outcome)
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
  const past = meetings
    .filter(m => new Date(m.start_time).getTime() < now || !!m.outcome)
    .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
    .slice(0, 5)

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <div className="flex items-center gap-2 mb-3">
        <Calendar className="w-3.5 h-3.5 text-violet-500" />
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Citas</p>
      </div>

      {meetings.length === 0 ? (
        <p className="text-xs text-gray-400">Sin citas registradas</p>
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wide mb-1.5">Próximas ({upcoming.length})</p>
              <ul className="space-y-2">
                {upcoming.map(m => <MeetingRow key={m.id} m={m} isPast={false} />)}
              </ul>
            </div>
          )}
          {past.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Pasadas (últimas 5)</p>
              <ul className="space-y-2">
                {past.map(m => <MeetingRow key={m.id} m={m} isPast />)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MeetingRow({ m, isPast }: { m: Meeting; isPast: boolean }) {
  const router = useRouter()
  const [showOutcome, setShowOutcome] = useState(false)
  const [reason, setReason] = useState(m.outcome_notes ?? '')
  const [isPending, startTransition] = useTransition()
  const supabase = createClient()
  const hasOutcome = !!m.outcome
  const outcomeInfo = OUTCOMES.find(o => o.value === m.outcome)

  function saveOutcome(value: string) {
    startTransition(async () => {
      const notes = (value === 'rejected_by_verifty' && reason.trim()) ? reason.trim() : null
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from('calendar_events') as any)
        .update({ outcome: value, outcome_notes: notes })
        .eq('id', m.id)
      setShowOutcome(false)
      router.refresh()
    })
  }

  const opacity = hasOutcome ? 'opacity-60' : ''

  return (
    <li className={`${opacity}`}>
      <div className="flex items-start gap-2">
        <Calendar className={`w-3 h-3 mt-0.5 shrink-0 ${isPast ? 'text-gray-400' : 'text-emerald-600'}`} />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-700 truncate">{m.title ?? 'Cita'}</p>
          <p className={`text-[10px] ${isPast ? 'text-gray-400' : 'text-emerald-600'}`}>{formatDateTime(m.start_time)}</p>
          {outcomeInfo && (
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${outcomeInfo.color} mt-0.5 inline-block`}>
              {outcomeInfo.label}
            </span>
          )}
          {m.outcome_notes && (
            <p className="text-[9px] text-gray-400 mt-0.5 italic">{m.outcome_notes}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {m.meet_link && (
            <a href={m.meet_link} target="_blank" rel="noopener noreferrer"
              className="text-violet-500 hover:text-violet-700" title="Abrir Meet">
              <Video className="w-3.5 h-3.5" />
            </a>
          )}
          {isPast && !hasOutcome && (
            <button onClick={() => setShowOutcome(o => !o)} title="Marcar resultado"
              className="text-gray-400 hover:text-violet-600 transition-colors">
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showOutcome ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Outcome picker */}
      {showOutcome && (
        <div className="mt-2 ml-5 p-2 bg-gray-50 rounded-lg border border-gray-100 space-y-1.5">
          {OUTCOMES.map(o => (
            <div key={o.value}>
              <button onClick={() => o.value === 'rejected_by_verifty' ? null : saveOutcome(o.value)}
                disabled={isPending}
                className={`w-full text-left text-[10px] px-2 py-1 rounded transition-colors hover:bg-white ${
                  o.value === 'rejected_by_verifty' ? 'font-medium text-gray-700' : 'text-gray-600 hover:text-gray-800'
                }`}>
                {o.label}
              </button>
              {o.value === 'rejected_by_verifty' && (
                <div className="flex gap-1 mt-1 px-2">
                  <input value={reason} onChange={e => setReason(e.target.value)}
                    placeholder="¿Por qué se rechazó?"
                    className="flex-1 text-[10px] px-2 py-1 border border-gray-200 rounded outline-none focus:border-violet-400 text-gray-900" />
                  <button onClick={() => saveOutcome('rejected_by_verifty')} disabled={isPending}
                    className="text-[10px] px-2 py-1 bg-violet-600 text-white rounded disabled:opacity-50">
                    OK
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </li>
  )
}
