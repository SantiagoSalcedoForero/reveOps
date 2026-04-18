'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight, Calendar as CalIcon } from 'lucide-react'
import { CalendarWeekView } from './calendar-week-view'
import { CalendarDayView } from './calendar-day-view'
import { CalendarMonthView } from './calendar-month-view'
import { CalendarQuarterView } from './calendar-quarter-view'

type ViewMode = 'agenda' | 'day' | 'month' | 'quarter'

interface Props {
  events: any[]
  tasks:  any[]
}

const VIEWS: { key: ViewMode; label: string }[] = [
  { key: 'agenda',   label: 'Agenda' },
  { key: 'day',      label: 'Día' },
  { key: 'month',    label: 'Mes' },
  { key: 'quarter',  label: 'Trimestre' },
]

function bogotaToday(): Date {
  // Today, snapped to local midnight
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function fmtRange(view: ViewMode, anchor: Date): string {
  if (view === 'day') {
    return new Intl.DateTimeFormat('es-CO', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      timeZone: 'America/Bogota',
    }).format(anchor)
  }
  if (view === 'month') {
    return new Intl.DateTimeFormat('es-CO', {
      month: 'long', year: 'numeric',
      timeZone: 'America/Bogota',
    }).format(anchor)
  }
  if (view === 'quarter') {
    const m = anchor.getMonth()
    const q = Math.floor(m / 3) + 1
    return `T${q} ${anchor.getFullYear()}`
  }
  return 'Próximos eventos'
}

export function CalendarViews({ events, tasks }: Props) {
  const [view, setView] = useState<ViewMode>('agenda')
  const [anchor, setAnchor] = useState<Date>(bogotaToday())

  function navigate(direction: -1 | 1) {
    const d = new Date(anchor)
    if (view === 'day')      d.setDate(d.getDate() + direction)
    if (view === 'month')    d.setMonth(d.getMonth() + direction)
    if (view === 'quarter')  d.setMonth(d.getMonth() + direction * 3)
    setAnchor(d)
  }

  function jumpToday() {
    setAnchor(bogotaToday())
  }

  return (
    <>
      {/* View switcher + navigation */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex gap-1.5">
          {VIEWS.map(v => (
            <button key={v.key} onClick={() => setView(v.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                view === v.key
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
              }`}>
              {v.label}
            </button>
          ))}
        </div>

        {view !== 'agenda' && (
          <>
            <div className="flex items-center gap-1 ml-2">
              <button onClick={() => navigate(-1)}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => navigate(1)}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <button onClick={jumpToday}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">
              <CalIcon className="w-3 h-3" />
              Hoy
            </button>
            <span className="text-sm font-semibold text-gray-700 capitalize">
              {fmtRange(view, anchor)}
            </span>
          </>
        )}
      </div>

      {/* Render the selected view */}
      {view === 'agenda'  && <CalendarWeekView    events={events} tasks={tasks} />}
      {view === 'day'     && <CalendarDayView     events={events} tasks={tasks} anchor={anchor} />}
      {view === 'month'   && <CalendarMonthView   events={events} tasks={tasks} anchor={anchor} />}
      {view === 'quarter' && <CalendarQuarterView events={events} tasks={tasks} anchor={anchor} />}
    </>
  )
}
