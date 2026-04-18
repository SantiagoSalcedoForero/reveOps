'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X, Clock, Search, User, UserCheck } from 'lucide-react'
import { getAvailableSlots, scheduleMeeting } from '@/lib/calendar/actions'
import type { AvailableSlot } from '@/lib/google/calendar'

interface Profile { id: string; full_name: string; email: string; scheduling_enabled: boolean }
interface LeadOption    { id: string; name: string; email: string | null }
interface ContactOption { id: string; name: string; email: string | null }

const inputCls = 'w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400'

const DURATIONS = [30, 45, 60]

interface Props {
  profiles: Profile[]
  leads: LeadOption[]
  contacts: ContactOption[]
  onClose: () => void
  /** Pre-vincula el evento a un trato cuando se abre desde la page del trato */
  defaultDealId?: string | null
  /** Pre-selecciona un lead/contacto (útil cuando se abre desde detalle) */
  defaultLink?: { type: 'lead' | 'contact'; id: string; name?: string } | null
  defaultTitle?: string
  defaultEmail?: string | null
}

type LinkType = 'none' | 'lead' | 'contact'

export function ScheduleMeetingModal({ profiles, leads, contacts, onClose, defaultDealId, defaultLink, defaultTitle, defaultEmail }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [step, setStep] = useState<'form' | 'slots'>('form')
  const [title, setTitle] = useState(defaultTitle ?? '')
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState(30)
  const [externalEmail, setExternalEmail] = useState(defaultEmail ?? '')
  const [attendeeIds, setAttendeeIds] = useState<string[]>([])

  const [linkType, setLinkType] = useState<LinkType>(defaultLink?.type ?? 'none')
  const [linkedId, setLinkedId] = useState<string>(defaultLink?.id ?? '')
  const [linkSearch, setLinkSearch] = useState('')
  const [linkDropdownOpen, setLinkDropdownOpen] = useState(false)
  const linkSearchRef = useRef<HTMLDivElement>(null)

  const [slots, setSlots] = useState<AvailableSlot[]>([])
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Close link dropdown on click outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (linkSearchRef.current && !linkSearchRef.current.contains(e.target as Node)) {
        setLinkDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const options = linkType === 'lead' ? leads : linkType === 'contact' ? contacts : []
  const selectedEntity = options.find(o => o.id === linkedId) ?? null

  const filteredOptions = useMemo(() => {
    if (!linkSearch.trim()) return options.slice(0, 20)
    const q = linkSearch.toLowerCase()
    return options.filter(o =>
      o.name.toLowerCase().includes(q) || (o.email && o.email.toLowerCase().includes(q))
    ).slice(0, 20)
  }, [options, linkSearch])

  function toggleAttendee(id: string) {
    setAttendeeIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  function switchLinkType(t: LinkType) {
    setLinkType(t)
    setLinkedId('')
    setLinkSearch('')
    setLinkDropdownOpen(false)
    // Auto-fill externalEmail from the linked entity later via effect
  }

  function selectLinked(o: LeadOption | ContactOption) {
    setLinkedId(o.id)
    setLinkSearch('')
    setLinkDropdownOpen(false)
    // Auto-fill externalEmail if empty
    if (!externalEmail && o.email) setExternalEmail(o.email)
  }

  function clearLinked() {
    setLinkedId('')
    setLinkSearch('')
  }

  function handleFindSlots() {
    if (!title.trim()) { setError('El título es requerido'); return }
    if (attendeeIds.length === 0) { setError('Selecciona al menos un participante'); return }
    setError(null)

    startTransition(async () => {
      const res = await getAvailableSlots({ profileIds: attendeeIds, durationMin: duration })
      if (res.error) { setError(res.error); return }
      if (res.slots.length === 0) { setError('No hay slots disponibles. Revisa la disponibilidad del equipo.'); return }
      setSlots(res.slots)
      setStep('slots')
    })
  }

  function handleSchedule() {
    if (!selectedSlot) return

    startTransition(async () => {
      const res = await scheduleMeeting({
        title: title.trim(),
        description: description.trim() || null,
        startTime: selectedSlot.start,
        endTime: selectedSlot.end,
        attendeeProfileIds: selectedSlot.profileIds,
        externalEmail: externalEmail.trim() || null,
        leadId: linkType === 'lead' ? (linkedId || null) : null,
        contactId: linkType === 'contact' ? (linkedId || null) : null,
        dealId: defaultDealId ?? null,
      })
      if (res.error) { setError(res.error); return }
      onClose()
      router.refresh()
    })
  }

  const schedulingProfiles = profiles.filter(p => p.scheduling_enabled)

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-900">
            {step === 'form' ? 'Nueva reunión' : 'Selecciona un horario'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>

        {error && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">{error}</p>}

        {step === 'form' ? (
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Título *</label>
              <input value={title} onChange={e => setTitle(e.target.value)}
                className={inputCls} placeholder="Demo Verifty — Empresa XYZ" />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Descripción</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)}
                className={`${inputCls} resize-none`} rows={2} placeholder="Agenda, objetivos..." />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Duración</label>
              <div className="flex gap-2">
                {DURATIONS.map(d => (
                  <button key={d} type="button" onClick={() => setDuration(d)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      duration === d ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    {d} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Participantes internos *</label>
              {schedulingProfiles.length === 0 ? (
                <p className="text-[10px] text-gray-400 italic">Nadie tiene disponibilidad activa. Ve a Perfil o Admin.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {schedulingProfiles.map(p => (
                    <button key={p.id} type="button" onClick={() => toggleAttendee(p.id)}
                      className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                        attendeeIds.includes(p.id) ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                      }`}>
                      {p.full_name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Link to lead/contact */}
            {defaultLink?.name ? (
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Reunión con</label>
                <div className={`${inputCls} flex items-center gap-2`}>
                  {defaultLink.type === 'lead' ? <User className="w-3 h-3 text-blue-500 shrink-0" /> : <UserCheck className="w-3 h-3 text-violet-500 shrink-0" />}
                  <span className="text-gray-800 font-medium">{defaultLink.name}</span>
                  {externalEmail && <span className="text-gray-400 text-[10px]">· {externalEmail}</span>}
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Vincular a (opcional)</label>
                <div className="flex gap-1.5 mb-2">
                  <button type="button" onClick={() => switchLinkType('none')}
                    className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                      linkType === 'none' ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    Ninguno
                  </button>
                  <button type="button" onClick={() => switchLinkType('lead')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                      linkType === 'lead' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    <User className="w-2.5 h-2.5" />
                    Lead
                  </button>
                  <button type="button" onClick={() => switchLinkType('contact')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                      linkType === 'contact' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    <UserCheck className="w-2.5 h-2.5" />
                    Contacto
                  </button>
                </div>

                {linkType !== 'none' && (
                  <div ref={linkSearchRef}>
                    {selectedEntity ? (
                      <div className={`${inputCls} flex items-center justify-between`}>
                        <span className="truncate">
                          {selectedEntity.name}
                          {selectedEntity.email && <span className="text-gray-400 ml-1.5">· {selectedEntity.email}</span>}
                        </span>
                        <button type="button" onClick={clearLinked} className="text-gray-400 hover:text-gray-600 ml-2 shrink-0">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                        <input
                          value={linkSearch}
                          onChange={e => { setLinkSearch(e.target.value); setLinkDropdownOpen(true) }}
                          onFocus={() => setLinkDropdownOpen(true)}
                          className={`${inputCls} pl-7`}
                          placeholder={`Buscar ${linkType === 'lead' ? 'lead' : 'contacto'} por nombre o email...`}
                        />
                        {linkDropdownOpen && filteredOptions.length > 0 && (
                          <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                            {filteredOptions.map(o => (
                              <button key={o.id} type="button" onClick={() => selectLinked(o)}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 transition-colors">
                                <span className="font-medium text-gray-800">{o.name}</span>
                                {o.email && <span className="text-gray-400 ml-1.5">· {o.email}</span>}
                              </button>
                            ))}
                          </div>
                        )}
                        {linkDropdownOpen && linkSearch && filteredOptions.length === 0 && (
                          <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                            <p className="text-xs text-gray-400">Sin resultados</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Email del cliente (opcional)</label>
              <input value={externalEmail} onChange={e => setExternalEmail(e.target.value)}
                className={inputCls} type="email" placeholder="cliente@empresa.com" />
              {selectedEntity?.email && <p className="text-[10px] text-gray-400 mt-0.5">Pre-rellenado desde {linkType === 'lead' ? 'lead' : 'contacto'}</p>}
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={onClose}
                className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Cancelar
              </button>
              <button onClick={handleFindSlots} disabled={isPending}
                className="flex-1 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
                {isPending ? 'Buscando...' : 'Buscar horarios'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {slots.map(slot => {
              const isSelected = selectedSlot?.start === slot.start
              const date = new Date(slot.start)
              const label = new Intl.DateTimeFormat('es-CO', {
                weekday: 'short', day: 'numeric', month: 'short',
                hour: '2-digit', minute: '2-digit',
                timeZone: 'America/Bogota',
              }).format(date)
              return (
                <button key={slot.start} onClick={() => setSelectedSlot(slot)}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border transition-colors text-left ${
                    isSelected ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:bg-gray-50'
                  }`}>
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs text-gray-800 flex-1">{label}</span>
                  <span className="text-[10px] text-gray-400">{slot.profileIds.length} disp.</span>
                </button>
              )
            })}

            <div className="flex gap-2 pt-3">
              <button onClick={() => setStep('form')}
                className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Volver
              </button>
              <button onClick={handleSchedule} disabled={!selectedSlot || isPending}
                className="flex-1 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-40 rounded-lg">
                {isPending ? 'Agendando...' : 'Agendar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
