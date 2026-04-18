'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Video, X, CheckCircle2, User, ListTodo, Calendar as CalIcon, AlertCircle, Building2, DollarSign, XCircle, Phone, MessageCircle, RotateCcw } from 'lucide-react'
import { cancelMeeting, completeMeeting, noShowMeeting } from '@/lib/calendar/actions'
import { updateTaskStatus } from '@/lib/tasks/actions'
import { useRouter } from 'next/navigation'
import { PRIORITY_LABELS, PRIORITY_STYLES, TYPE_LABELS } from '@/lib/tasks/types'

interface EventRow {
  id: string
  title: string
  description: string | null
  start_time: string
  end_time: string
  meet_link: string | null
  status: string
  lead_id: string | null
  contact_id: string | null
  deal_id: string | null
  organizer: { full_name: string; avatar_url: string | null } | null
  lead:    { id: string; first_name: string; last_name: string | null } | null
  contact: { id: string; first_name: string; last_name: string | null } | null
  deal:    { id: string; name: string } | null
}

interface TaskRow {
  id: string
  title: string
  description: string | null
  due_date: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  task_type: string | null
  related_lead:    { id: string; first_name: string; last_name: string | null } | null
  related_contact: { id: string; first_name: string; last_name: string | null } | null
  related_company: { id: string; name: string } | null
  related_deal:    { id: string; name: string } | null
}

function isPendingEvent(status: string) {
  return status === 'scheduled' || status === 'confirmed'
}

const EVENT_STATUS_STYLES: Record<string, string> = {
  scheduled: 'bg-blue-50 border-blue-200 text-blue-700',
  completed: 'bg-green-50 border-green-200 text-green-700',
  cancelled: 'bg-zinc-50 border-zinc-200 text-zinc-600',
  no_show:   'bg-red-50 border-red-200 text-red-600',
}

type Item =
  | { kind: 'event'; time: string; data: EventRow }
  | { kind: 'task';  time: string; data: TaskRow }

function bogotaDayKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

function isOverdueTask(due: string): boolean {
  return new Date(due).getTime() < Date.now()
}

interface Props {
  events: EventRow[]
  tasks:  TaskRow[]
}

type ModalStep = 'main' | 'complete' | 'no_show'

export function CalendarWeekView({ events, tasks }: Props) {
  const router = useRouter()
  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null)
  const [modalStep, setModalStep] = useState<ModalStep>('main')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  function openEvent(e: EventRow) {
    setSelectedEvent(e)
    setModalStep('main')
    setNotes('')
  }

  function closeModal() {
    setSelectedEvent(null)
    setModalStep('main')
    setNotes('')
  }

  const [showPast, setShowPast] = useState(false)

  const { pendingGrouped, pendingDays, pastEvents } = useMemo(() => {
    const pending: Item[] = []
    const past: EventRow[] = []

    for (const e of events) {
      if (isPendingEvent(e.status)) {
        pending.push({ kind: 'event', time: e.start_time, data: e })
      } else {
        past.push(e)
      }
    }
    for (const t of tasks) {
      pending.push({ kind: 'task', time: t.due_date, data: t })
    }
    pending.sort((a, b) => a.time.localeCompare(b.time))
    past.sort((a, b) => b.start_time.localeCompare(a.start_time))

    const map: Record<string, Item[]> = {}
    for (const it of pending) {
      const k = bogotaDayKey(it.time)
      if (!map[k]) map[k] = []
      map[k].push(it)
    }
    return { pendingGrouped: map, pendingDays: Object.keys(map).sort(), pastEvents: past }
  }, [events, tasks])

  async function handleComplete() {
    if (!selectedEvent || saving) return
    setSaving(true)
    await completeMeeting(selectedEvent.id, notes)
    closeModal()
    setSaving(false)
    router.refresh()
  }

  async function handleNoShow() {
    if (!selectedEvent || saving) return
    setSaving(true)
    await noShowMeeting(selectedEvent.id, notes)
    closeModal()
    setSaving(false)
    router.refresh()
  }

  async function handleCancel() {
    if (!selectedEvent) return
    if (!confirm('¿Cancelar esta reunión? Se eliminará de Google Calendar.')) return
    setSaving(true)
    await cancelMeeting(selectedEvent.id)
    closeModal()
    setSaving(false)
    router.refresh()
  }

  async function handleCompleteTask(taskId: string) {
    await updateTaskStatus(taskId, 'completed')
    router.refresh()
  }

  if (events.length === 0 && tasks.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-12 text-center">
        <p className="text-sm text-gray-500">Sin eventos próximos</p>
        <p className="text-[10px] text-gray-500 mt-1">Agenda una reunión o crea una tarea con vencimiento</p>
      </div>
    )
  }

  return (
    <>
      {/* Legend */}
      <div className="flex items-center gap-3 mb-4 text-[10px] text-gray-500 flex-wrap">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-blue-400" />
          Reunión
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
          Tarea
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
          Vencida
        </span>
      </div>

      {/* Pending events + tasks */}
      {pendingDays.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-8 text-center mb-4">
          <p className="text-sm text-gray-500">Sin reuniones pendientes</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingDays.map(day => {
            const date = new Date(day + 'T12:00:00')
            const label = new Intl.DateTimeFormat('es-CO', {
              weekday: 'long', day: 'numeric', month: 'long',
              timeZone: 'America/Bogota',
            }).format(date)
            return (
              <div key={day}>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
                <div className="space-y-2">
                  {pendingGrouped[day].map(it => it.kind === 'event'
                    ? <EventCard key={`e-${it.data.id}`} e={it.data} onClick={() => openEvent(it.data)} />
                    : <TaskCard  key={`t-${it.data.id}`} t={it.data} onComplete={() => handleCompleteTask(it.data.id)} />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Past / resolved events */}
      {pastEvents.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowPast(!showPast)}
            className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 hover:text-gray-700">
            <span>{showPast ? '▾' : '▸'}</span>
            Reuniones pasadas ({pastEvents.length})
          </button>
          {showPast && (
            <div className="space-y-2">
              {pastEvents.map(e => (
                <EventCard key={`past-${e.id}`} e={e} onClick={() => openEvent(e)} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Event detail modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) closeModal() }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5">
            <div className="flex items-start justify-between mb-3">
              <h2 className="text-sm font-bold text-gray-900 pr-4">{selectedEvent.title}</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-600 mb-2">
              {new Intl.DateTimeFormat('es-CO', {
                weekday: 'long', day: 'numeric', month: 'long',
                hour: '2-digit', minute: '2-digit',
                timeZone: 'America/Bogota',
              }).format(new Date(selectedEvent.start_time))}
              {' – '}
              {new Intl.DateTimeFormat('es-CO', {
                hour: '2-digit', minute: '2-digit',
                timeZone: 'America/Bogota',
              }).format(new Date(selectedEvent.end_time))}
            </p>

            {/* Lead/Contact badges */}
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              {selectedEvent.lead && (
                <Link href={`/leads/${selectedEvent.lead.id}`} onClick={closeModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-xs font-medium text-violet-700 hover:bg-violet-100">
                  <User className="w-3 h-3" />
                  {[selectedEvent.lead.first_name, selectedEvent.lead.last_name].filter(Boolean).join(' ')}
                </Link>
              )}
              {selectedEvent.contact && (
                <Link href={`/contacts/${selectedEvent.contact.id}`} onClick={closeModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-medium text-blue-700 hover:bg-blue-100">
                  <User className="w-3 h-3" />
                  {[selectedEvent.contact.first_name, selectedEvent.contact.last_name].filter(Boolean).join(' ')}
                </Link>
              )}
              {selectedEvent.deal && (
                <Link href={`/pipeline/${selectedEvent.deal.id}`} onClick={closeModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-medium text-amber-700 hover:bg-amber-100">
                  <DollarSign className="w-3 h-3" />
                  {selectedEvent.deal.name}
                </Link>
              )}
            </div>

            {selectedEvent.meet_link && (
              <a href={selectedEvent.meet_link} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg mb-3">
                <Video className="w-3.5 h-3.5" />
                Abrir Google Meet
              </a>
            )}

            {selectedEvent.description && (
              <p className="text-xs text-gray-700 mb-3 whitespace-pre-wrap border-t border-gray-100 pt-3">{selectedEvent.description}</p>
            )}

            {/* Status badge for resolved events */}
            {!isPendingEvent(selectedEvent.status) && (
              <div className={`rounded-lg px-3 py-2 mb-3 text-xs font-medium ${
                selectedEvent.status === 'completed' ? 'bg-green-50 text-green-700' :
                selectedEvent.status === 'no_show' ? 'bg-red-50 text-red-700' :
                'bg-zinc-50 text-zinc-600'
              }`}>
                {selectedEvent.status === 'completed' ? 'Reunión realizada' :
                 selectedEvent.status === 'no_show' ? 'No se presentó' :
                 selectedEvent.status === 'cancelled' ? 'Cancelada' : selectedEvent.status}
              </div>
            )}

            {/* === MAIN STEP: Choose outcome === */}
            {isPendingEvent(selectedEvent.status) && modalStep === 'main' && (
              <div className="border-t border-gray-100 pt-3 space-y-2">
                <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-2">¿Qué pasó con esta reunión?</p>
                <button onClick={() => setModalStep('complete')}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 hover:border-green-300 hover:bg-green-50/50 transition-colors text-left">
                  <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-900">Se realizó</p>
                    <p className="text-[10px] text-gray-500">Marcar como completada y registrar notas</p>
                  </div>
                </button>
                <button onClick={() => setModalStep('no_show')}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 hover:border-red-300 hover:bg-red-50/50 transition-colors text-left">
                  <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-900">No se realizó</p>
                    <p className="text-[10px] text-gray-500">No se presentó o no se pudo hacer</p>
                  </div>
                </button>
                <button onClick={handleCancel} disabled={saving}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 hover:border-zinc-300 hover:bg-zinc-50/50 transition-colors text-left">
                  <X className="w-5 h-5 text-zinc-400 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-gray-900">Cancelar reunión</p>
                    <p className="text-[10px] text-gray-500">Eliminar de Google Calendar</p>
                  </div>
                </button>
              </div>
            )}

            {/* === COMPLETE STEP === */}
            {isPendingEvent(selectedEvent.status) && modalStep === 'complete' && (
              <div className="border-t border-gray-100 pt-3">
                <button onClick={() => setModalStep('main')} className="text-[10px] text-gray-500 hover:text-gray-700 mb-2">← Volver</button>
                <p className="text-xs font-semibold text-gray-900 mb-2">Reunión realizada</p>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  rows={3}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-green-400 text-gray-900 placeholder:text-gray-400 resize-none"
                  placeholder="Resumen de la reunión, próximos pasos, acuerdos..." />
                <button onClick={handleComplete} disabled={saving}
                  className="w-full mt-3 py-2.5 text-xs font-medium text-white bg-green-500 hover:bg-green-600 disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {saving ? 'Guardando...' : 'Marcar como realizada'}
                </button>
              </div>
            )}

            {/* === NO SHOW STEP === */}
            {isPendingEvent(selectedEvent.status) && modalStep === 'no_show' && (
              <div className="border-t border-gray-100 pt-3">
                <button onClick={() => setModalStep('main')} className="text-[10px] text-gray-500 hover:text-gray-700 mb-2">← Volver</button>
                <p className="text-xs font-semibold text-gray-900 mb-2">No se realizó</p>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  rows={3}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-red-400 text-gray-900 placeholder:text-gray-400 resize-none"
                  placeholder="¿Por qué no se realizó? Ej: no se conectó, canceló de último momento..." />
                <button onClick={handleNoShow} disabled={saving}
                  className="w-full mt-3 py-2.5 text-xs font-medium text-white bg-red-500 hover:bg-red-600 disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5" />
                  {saving ? 'Guardando...' : 'Marcar como no realizada'}
                </button>

                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-2">Acciones</p>
                  <div className="flex gap-2">
                    {selectedEvent.lead && (
                      <Link href={`/leads/${selectedEvent.lead.id}`} onClick={closeModal}
                        className="flex-1 py-2 text-xs font-medium text-violet-600 hover:bg-violet-50 border border-violet-200 rounded-lg inline-flex items-center justify-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Contactar lead
                      </Link>
                    )}
                    {selectedEvent.contact && (
                      <Link href={`/contacts/${selectedEvent.contact.id}`} onClick={closeModal}
                        className="flex-1 py-2 text-xs font-medium text-blue-600 hover:bg-blue-50 border border-blue-200 rounded-lg inline-flex items-center justify-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Contactar
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function EventCard({ e, onClick }: { e: EventRow; onClick: () => void }) {
  const startTime = fmtTime(e.start_time)
  const endTime = fmtTime(e.end_time)
  const isDone = e.status === 'completed' || e.status === 'no_show' || e.status === 'cancelled'
  return (
    <button onClick={onClick}
      className={`w-full text-left rounded-xl border-l-4 border border-gray-200 px-4 py-3 hover:shadow-sm transition-shadow ${
        e.status === 'completed' ? 'bg-green-50/30 border-l-green-400' :
        e.status === 'no_show' ? 'bg-red-50/30 border-l-red-400' :
        e.status === 'cancelled' ? 'bg-zinc-50 border-l-zinc-300' :
        'bg-white border-l-blue-400'
      }`}>
      <div className="flex items-start gap-3">
        <div className={`text-xs font-medium w-20 shrink-0 ${isDone ? 'text-gray-400' : 'text-gray-500'}`}>
          {startTime}
          <span className="text-gray-300 mx-1">–</span>
          {endTime}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold truncate inline-flex items-center gap-1.5 ${isDone ? 'text-gray-500' : 'text-gray-900'}`}>
            {e.status === 'completed' ? <CheckCircle2 className="w-3 h-3 text-green-500" /> :
             e.status === 'no_show' ? <XCircle className="w-3 h-3 text-red-500" /> :
             <CalIcon className="w-3 h-3 text-blue-500" />}
            {isDone ? <span className="line-through">{e.title}</span> : e.title}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {e.lead && (
              <Link href={`/leads/${e.lead.id}`} onClick={ev => ev.stopPropagation()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-[10px] font-medium text-violet-700 hover:bg-violet-100 transition-colors">
                <User className="w-2.5 h-2.5" />
                {[e.lead.first_name, e.lead.last_name].filter(Boolean).join(' ')}
              </Link>
            )}
            {e.contact && (
              <Link href={`/contacts/${e.contact.id}`} onClick={ev => ev.stopPropagation()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-medium text-blue-700 hover:bg-blue-100 transition-colors">
                <User className="w-2.5 h-2.5" />
                {[e.contact.first_name, e.contact.last_name].filter(Boolean).join(' ')}
              </Link>
            )}
            {e.deal && (
              <Link href={`/pipeline/${e.deal.id}`} onClick={ev => ev.stopPropagation()}
                className="text-[10px] text-violet-600 hover:underline">
                {e.deal.name}
              </Link>
            )}
            {e.meet_link && (
              <a href={e.meet_link} target="_blank" rel="noopener noreferrer"
                onClick={ev => ev.stopPropagation()}
                className="text-[10px] text-green-600 hover:underline inline-flex items-center gap-0.5">
                <Video className="w-2.5 h-2.5" />
                Meet
              </a>
            )}
          </div>
        </div>
      </div>
    </button>
  )
}

function TaskCard({ t, onComplete }: { t: TaskRow; onComplete: () => void }) {
  const overdue = isOverdueTask(t.due_date)
  const time = fmtTime(t.due_date)
  return (
    <div className={`bg-white rounded-xl border-l-4 border px-4 py-3 ${
      overdue ? 'border-red-200 border-l-red-500 bg-red-50/30' : 'border-amber-100 border-l-amber-400'
    }`}>
      <div className="flex items-start gap-3">
        <div className={`text-xs font-medium w-20 shrink-0 ${overdue ? 'text-red-500' : 'text-gray-500'}`}>
          {overdue && <AlertCircle className="w-3 h-3 inline mr-0.5" />}
          {time}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate inline-flex items-center gap-1.5">
            <ListTodo className={`w-3 h-3 ${overdue ? 'text-red-500' : 'text-amber-500'}`} />
            {t.title}
          </p>
          {t.description && (
            <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{t.description}</p>
          )}
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded-full border ${
              overdue ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}>
              {overdue ? 'Vencida' : 'Tarea'}
            </span>
            {t.priority !== 'medium' && (
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${PRIORITY_STYLES[t.priority]}`}>
                {PRIORITY_LABELS[t.priority]}
              </span>
            )}
            {t.task_type && (
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">
                {TYPE_LABELS[t.task_type as keyof typeof TYPE_LABELS] ?? t.task_type}
              </span>
            )}
            {t.related_lead && (
              <Link href={`/leads/${t.related_lead.id}`} className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-0.5">
                <User className="w-2.5 h-2.5" />
                {[t.related_lead.first_name, t.related_lead.last_name].filter(Boolean).join(' ')}
              </Link>
            )}
            {t.related_contact && (
              <Link href={`/contacts/${t.related_contact.id}`} className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-0.5">
                <User className="w-2.5 h-2.5" />
                {[t.related_contact.first_name, t.related_contact.last_name].filter(Boolean).join(' ')}
              </Link>
            )}
            {t.related_company && (
              <Link href={`/companies/${t.related_company.id}`} className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-0.5">
                <Building2 className="w-2.5 h-2.5" />
                {t.related_company.name}
              </Link>
            )}
            {t.related_deal && (
              <Link href={`/pipeline/${t.related_deal.id}`} className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-0.5">
                <DollarSign className="w-2.5 h-2.5" />
                {t.related_deal.name}
              </Link>
            )}
            <button onClick={onComplete}
              className="ml-auto text-[10px] text-green-600 hover:underline inline-flex items-center gap-0.5">
              <CheckCircle2 className="w-2.5 h-2.5" />
              Completar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
