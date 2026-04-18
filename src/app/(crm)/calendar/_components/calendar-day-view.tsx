'use client'

import Link from 'next/link'
import { Video, ListTodo, AlertCircle, User, Building2 } from 'lucide-react'
import { bogotaDayKey, fmtTime, isOverdueTask, dateInLocalKey, type EventRow, type TaskRow } from './calendar-shared'

interface Props {
  events: EventRow[]
  tasks:  TaskRow[]
  anchor: Date
}

const HOUR_START = 6   // 6am
const HOUR_END   = 22  // 10pm
const HOURS = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i)
const HOUR_PX = 60     // pixels per hour

function localHour(iso: string): number {
  const d = new Date(iso)
  // Convert to Bogota — UTC-5
  const utcMs = d.getTime()
  const bogotaMs = utcMs - 5 * 3_600_000
  const bogotaD = new Date(bogotaMs)
  return bogotaD.getUTCHours() + bogotaD.getUTCMinutes() / 60
}

export function CalendarDayView({ events, tasks, anchor }: Props) {
  const dayKey = dateInLocalKey(anchor)
  const dayEvents = events.filter(e => bogotaDayKey(e.start_time) === dayKey)
  const dayTasks  = tasks.filter(t => bogotaDayKey(t.due_date) === dayKey)

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="relative" style={{ height: HOURS.length * HOUR_PX }}>
        {/* Hour grid lines */}
        {HOURS.map(h => (
          <div key={h} className="absolute left-0 right-0 flex border-t border-gray-100"
            style={{ top: (h - HOUR_START) * HOUR_PX }}>
            <div className="w-14 shrink-0 text-[10px] text-gray-400 px-2 -mt-2 bg-white">
              {String(h).padStart(2, '0')}:00
            </div>
          </div>
        ))}

        {/* Events column */}
        <div className="absolute left-14 right-2 top-0 bottom-0">
          {dayEvents.map(e => {
            const startH = localHour(e.start_time)
            const endH   = localHour(e.end_time)
            const top    = Math.max(0, (startH - HOUR_START) * HOUR_PX)
            const height = Math.max(24, (endH - startH) * HOUR_PX - 2)
            return (
              <Link key={e.id} href={`#`}
                className="absolute left-0 right-1/2 mr-1 bg-blue-50 border-l-4 border-blue-400 border border-blue-200 rounded-md px-2 py-1 overflow-hidden hover:shadow-sm transition-shadow"
                style={{ top, height }}>
                <p className="text-[11px] font-semibold text-blue-900 truncate">{e.title}</p>
                <p className="text-[9px] text-blue-700">{fmtTime(e.start_time)} – {fmtTime(e.end_time)}</p>
                {e.lead && (
                  <span className="text-[9px] text-violet-600 truncate block">
                    {[e.lead.first_name, e.lead.last_name].filter(Boolean).join(' ')}
                  </span>
                )}
                {e.contact && (
                  <span className="text-[9px] text-violet-600 truncate block">
                    {[e.contact.first_name, e.contact.last_name].filter(Boolean).join(' ')}
                  </span>
                )}
                {e.meet_link && <Video className="w-2.5 h-2.5 text-green-600 inline" />}
              </Link>
            )
          })}

          {/* Tasks column (right half) */}
          {dayTasks.map(t => {
            const startH = localHour(t.due_date)
            const top = Math.max(0, (startH - HOUR_START) * HOUR_PX)
            const overdue = isOverdueTask(t.due_date)
            return (
              <div key={t.id}
                className={`absolute right-0 left-1/2 ml-1 px-2 py-1 rounded-md border border-l-4 overflow-hidden ${
                  overdue
                    ? 'bg-red-50 border-red-400 border-l-red-500'
                    : 'bg-amber-50 border-amber-400 border-l-amber-500'
                }`}
                style={{ top, height: 56 }}>
                <p className={`text-[11px] font-semibold truncate inline-flex items-center gap-1 ${overdue ? 'text-red-900' : 'text-amber-900'}`}>
                  <ListTodo className="w-2.5 h-2.5" />
                  {t.title}
                </p>
                <p className={`text-[9px] ${overdue ? 'text-red-700' : 'text-amber-700'}`}>
                  {overdue && <AlertCircle className="w-2.5 h-2.5 inline" />} {fmtTime(t.due_date)}
                </p>
                {t.related_lead && (
                  <Link href={`/leads/${t.related_lead.id}`} className="text-[9px] text-violet-600 hover:underline truncate block">
                    <User className="w-2.5 h-2.5 inline" /> {[t.related_lead.first_name, t.related_lead.last_name].filter(Boolean).join(' ')}
                  </Link>
                )}
                {t.related_company && (
                  <Link href={`/companies/${t.related_company.id}`} className="text-[9px] text-violet-600 hover:underline truncate block">
                    <Building2 className="w-2.5 h-2.5 inline" /> {t.related_company.name}
                  </Link>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {dayEvents.length === 0 && dayTasks.length === 0 && (
        <div className="text-center py-6 border-t border-gray-100">
          <p className="text-xs text-gray-400">Sin eventos ni tareas para este día</p>
        </div>
      )}
    </div>
  )
}
