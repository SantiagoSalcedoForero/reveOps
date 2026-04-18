'use client'

import { useMemo } from 'react'
import { ListTodo, Calendar as CalIcon } from 'lucide-react'
import { bogotaDayKey, dateInLocalKey, fmtTime, isOverdueTask, type EventRow, type TaskRow } from './calendar-shared'

interface Props {
  events: EventRow[]
  tasks:  TaskRow[]
  anchor: Date
}

const DAYS_OF_WEEK = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

interface DayCell {
  date: Date
  inMonth: boolean
  events: EventRow[]
  tasks: TaskRow[]
}

function buildMonthGrid(anchor: Date, events: EventRow[], tasks: TaskRow[]): DayCell[] {
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  const firstOfMonth = new Date(year, month, 1)
  const startDay = firstOfMonth.getDay()  // 0..6

  // Group items by date key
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

  const cells: DayCell[] = []
  // 6 rows × 7 cols = 42 cells, starting from the Sunday before the 1st of month
  const firstCellDate = new Date(year, month, 1 - startDay)
  for (let i = 0; i < 42; i++) {
    const d = new Date(firstCellDate)
    d.setDate(firstCellDate.getDate() + i)
    const k = dateInLocalKey(d)
    cells.push({
      date: d,
      inMonth: d.getMonth() === month,
      events: eventsByDay[k] ?? [],
      tasks:  tasksByDay[k] ?? [],
    })
  }
  return cells
}

export function CalendarMonthView({ events, tasks, anchor }: Props) {
  const cells = useMemo(() => buildMonthGrid(anchor, events, tasks), [anchor, events, tasks])
  const todayKey = dateInLocalKey(new Date())

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Header row */}
      <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
        {DAYS_OF_WEEK.map(d => (
          <div key={d} className="text-[10px] font-semibold text-gray-500 uppercase text-center py-2">{d}</div>
        ))}
      </div>

      {/* Cells */}
      <div className="grid grid-cols-7 grid-rows-6">
        {cells.map((c, i) => {
          const k = dateInLocalKey(c.date)
          const isToday = k === todayKey
          return (
            <div key={i}
              className={`border-r border-b border-gray-100 p-1.5 min-h-[100px] ${
                !c.inMonth ? 'bg-gray-50/40' : ''
              } ${isToday ? 'bg-violet-50/40' : ''}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-semibold ${
                  isToday ? 'text-violet-600' : c.inMonth ? 'text-gray-700' : 'text-gray-300'
                }`}>
                  {c.date.getDate()}
                </span>
                {(c.events.length + c.tasks.length) > 3 && (
                  <span className="text-[9px] text-gray-400">+{c.events.length + c.tasks.length - 3}</span>
                )}
              </div>

              <div className="space-y-0.5">
                {c.events.slice(0, 2).map(e => (
                  <div key={e.id}
                    className="text-[9px] px-1 py-0.5 bg-blue-100 text-blue-800 rounded truncate inline-flex items-center gap-0.5 w-full">
                    <CalIcon className="w-2 h-2 shrink-0" />
                    <span className="truncate">{fmtTime(e.start_time)} {e.title}</span>
                  </div>
                ))}
                {c.tasks.slice(0, 3 - Math.min(c.events.length, 2)).map(t => {
                  const overdue = isOverdueTask(t.due_date)
                  return (
                    <div key={t.id}
                      className={`text-[9px] px-1 py-0.5 rounded truncate inline-flex items-center gap-0.5 w-full ${
                        overdue ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                      <ListTodo className="w-2 h-2 shrink-0" />
                      <span className="truncate">{fmtTime(t.due_date)} {t.title}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
