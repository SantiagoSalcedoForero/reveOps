'use client'

import { useMemo } from 'react'
import { bogotaDayKey, dateInLocalKey, isOverdueTask, type EventRow, type TaskRow } from './calendar-shared'

interface Props {
  events: EventRow[]
  tasks:  TaskRow[]
  anchor: Date
}

const DAYS_OF_WEEK = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

interface DayCell {
  date: Date
  inMonth: boolean
  hasEvents: boolean
  hasTasks: boolean
  hasOverdue: boolean
}

function buildMiniMonth(anchor: Date, monthOffset: number, events: EventRow[], tasks: TaskRow[]): DayCell[] {
  const year = anchor.getFullYear()
  const month = anchor.getMonth() + monthOffset

  const eventsByDay: Record<string, EventRow[]> = {}
  for (const e of events) {
    const k = bogotaDayKey(e.start_time)
    if (!eventsByDay[k]) eventsByDay[k] = []
    eventsByDay[k].push(e)
  }
  const tasksByDay: Record<string, TaskRow[]> = {}
  for (const t of tasks) {
    const k = bogotaDayKey(t.due_date)
    if (!tasksByDay[k]) tasksByDay[k] = []
    tasksByDay[k].push(t)
  }

  const firstOfMonth = new Date(year, month, 1)
  const startDay = firstOfMonth.getDay()
  const cells: DayCell[] = []
  const firstCellDate = new Date(year, month, 1 - startDay)
  for (let i = 0; i < 42; i++) {
    const d = new Date(firstCellDate)
    d.setDate(firstCellDate.getDate() + i)
    const k = dateInLocalKey(d)
    const dayEvents = eventsByDay[k] ?? []
    const dayTasks = tasksByDay[k] ?? []
    cells.push({
      date: d,
      inMonth: d.getMonth() === ((month % 12 + 12) % 12),
      hasEvents: dayEvents.length > 0,
      hasTasks: dayTasks.length > 0,
      hasOverdue: dayTasks.some(t => isOverdueTask(t.due_date)),
    })
  }
  return cells
}

function MiniMonth({ anchor, offset, events, tasks }: { anchor: Date; offset: number; events: EventRow[]; tasks: TaskRow[] }) {
  const cells = useMemo(() => buildMiniMonth(anchor, offset, events, tasks), [anchor, offset, events, tasks])
  const todayKey = dateInLocalKey(new Date())

  // Compute label for the displayed month
  const labelDate = new Date(anchor.getFullYear(), anchor.getMonth() + offset, 1)
  const monthLabel = new Intl.DateTimeFormat('es-CO', {
    month: 'long', year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(labelDate)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-3">
      <p className="text-xs font-semibold text-gray-700 mb-2 capitalize text-center">{monthLabel}</p>
      <div className="grid grid-cols-7 gap-0.5">
        {DAYS_OF_WEEK.map(d => (
          <div key={d} className="text-[9px] font-semibold text-gray-400 text-center py-1">{d}</div>
        ))}
        {cells.map((c, i) => {
          const k = dateInLocalKey(c.date)
          const isToday = k === todayKey
          return (
            <div key={i} className="aspect-square flex flex-col items-center justify-center relative">
              <span className={`text-[10px] font-medium leading-none ${
                isToday ? 'text-violet-600 font-bold' :
                c.inMonth ? 'text-gray-700' : 'text-gray-300'
              }`}>
                {c.date.getDate()}
              </span>
              {/* Dots */}
              {(c.hasEvents || c.hasTasks) && (
                <div className="flex gap-0.5 mt-0.5">
                  {c.hasEvents && <span className="w-1 h-1 rounded-full bg-blue-400" />}
                  {c.hasTasks && !c.hasOverdue && <span className="w-1 h-1 rounded-full bg-amber-400" />}
                  {c.hasOverdue && <span className="w-1 h-1 rounded-full bg-red-500" />}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function CalendarQuarterView({ events, tasks, anchor }: Props) {
  // Compute the start month of the quarter containing anchor
  const quarterStartMonth = Math.floor(anchor.getMonth() / 3) * 3
  const quarterAnchor = new Date(anchor.getFullYear(), quarterStartMonth, 1)

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <MiniMonth anchor={quarterAnchor} offset={0} events={events} tasks={tasks} />
        <MiniMonth anchor={quarterAnchor} offset={1} events={events} tasks={tasks} />
        <MiniMonth anchor={quarterAnchor} offset={2} events={events} tasks={tasks} />
      </div>

      <div className="flex items-center justify-center gap-4 mt-4 text-[10px] text-gray-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-400" />
          Reuniones
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          Tareas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          Vencidas
        </span>
      </div>
    </div>
  )
}
