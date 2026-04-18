'use client'

import { useState } from 'react'
import { Calendar, Plus, Video, ExternalLink, StickyNote } from 'lucide-react'
import { formatDateTime } from '@/lib/utils/time'
import { ScheduleMeetingModal } from '@/app/(crm)/calendar/_components/schedule-meeting-modal'

interface Profile { id: string; full_name: string; email: string; scheduling_enabled: boolean }
interface LeadOption { id: string; name: string; email: string | null }
interface ContactOption { id: string; name: string; email: string | null }

interface Meeting {
  id: string
  title: string | null
  start_time: string
  end_time: string | null
  meet_link: string | null
  status: string | null
  google_event_id: string | null
  has_notes?: boolean
}

export function DealMeetingsSection({
  dealId, dealName, meetings, profiles, companyContacts, defaultContactId,
}: {
  dealId: string
  dealName: string
  meetings: Meeting[]
  profiles: Profile[]
  companyContacts: ContactOption[]
  defaultContactId?: string | null
}) {
  const [open, setOpen] = useState(false)

  const now = Date.now()
  const upcoming = meetings.filter(m => new Date(m.start_time).getTime() >= now)
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
  const past = meetings.filter(m => new Date(m.start_time).getTime() < now)
    .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
    .slice(0, 5)

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-violet-500" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Reuniones agendadas</p>
        </div>
        <button onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600 hover:text-violet-700">
          <Plus className="w-3 h-3" />
          Agendar
        </button>
      </div>

      {meetings.length === 0 ? (
        <p className="text-xs text-gray-400">Sin reuniones agendadas</p>
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wide mb-1.5">Próximas ({upcoming.length})</p>
              <ul className="space-y-2">
                {upcoming.map(m => <MeetingRow key={m.id} m={m} tone="upcoming" />)}
              </ul>
            </div>
          )}
          {past.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Pasadas</p>
              <ul className="space-y-2">
                {past.map(m => <MeetingRow key={m.id} m={m} tone="past" />)}
              </ul>
            </div>
          )}
        </div>
      )}

      {open && (
        <ScheduleMeetingModal
          profiles={profiles}
          leads={[]}
          contacts={companyContacts}
          defaultDealId={dealId}
          defaultTitle={`Reunión — ${dealName}`}
          defaultLink={defaultContactId ? { type: 'contact', id: defaultContactId } : null}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

function MeetingRow({ m, tone }: { m: Meeting; tone: 'upcoming' | 'past' }) {
  const color = tone === 'upcoming' ? 'text-emerald-600' : 'text-gray-500'
  return (
    <li className="flex items-start gap-2">
      <Calendar className={`w-3 h-3 mt-0.5 shrink-0 ${color}`} />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-700 truncate">{m.title ?? 'Reunión'}</p>
        <p className={`text-[10px] ${color}`}>{formatDateTime(m.start_time)}</p>
      </div>
      {tone === 'past' && !m.has_notes && (
        <span title="Sin notas — regístralas como 'Reunión' en el form de actividad"
          className="text-[9px] text-amber-500 inline-flex items-center gap-0.5 shrink-0">
          <StickyNote className="w-2.5 h-2.5" />
          sin notas
        </span>
      )}
      {m.meet_link && (
        <a href={m.meet_link} target="_blank" rel="noopener noreferrer"
          className="text-violet-500 hover:text-violet-700 shrink-0" title="Abrir Meet">
          <Video className="w-3.5 h-3.5" />
        </a>
      )}
      {m.google_event_id && (
        <a href={`https://calendar.google.com/calendar/event?eid=${btoa(m.google_event_id + ' primary').replace(/=/g,'')}`}
          target="_blank" rel="noopener noreferrer"
          className="text-gray-400 hover:text-gray-600 shrink-0" title="Abrir en Google Calendar">
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </li>
  )
}
