'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X, Search, User, UserCheck, Building2, DollarSign } from 'lucide-react'
import { createTask } from '@/lib/tasks/actions'
import { searchEntities, type EntityOption } from '@/lib/tasks/queries'
import {
  TASK_PRIORITIES, PRIORITY_LABELS,
  TASK_TYPES, TYPE_LABELS,
  type TaskPriority, type TaskType,
} from '@/lib/tasks/types'

interface Profile { id: string; full_name: string }

interface Props {
  profiles: Profile[]
  currentUserId: string
  defaultLeadId?: string
  defaultContactId?: string
  defaultCompanyId?: string
  defaultDealId?: string
  /** Contactos sugeridos (ej. de la empresa del trato) para seleccionar rápido sin buscar */
  suggestedContacts?: { id: string; name: string; email?: string | null }[]
  onClose: () => void
}

const inputCls = 'w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500'

type EntityType = 'lead' | 'contact' | 'company' | 'deal'

const ENTITY_META: Record<EntityType, { icon: any; label: string; color: string }> = {
  lead:    { icon: User,       label: 'Lead',     color: 'bg-blue-50 text-blue-700 border-blue-200' },
  contact: { icon: UserCheck,  label: 'Contacto', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  company: { icon: Building2,  label: 'Empresa',  color: 'bg-amber-50 text-amber-700 border-amber-200' },
  deal:    { icon: DollarSign, label: 'Trato',    color: 'bg-green-50 text-green-700 border-green-200' },
}

interface SelectedEntity {
  type: EntityType
  id: string
  name: string
}

/** Single entity picker (search + dropdown) */
function EntityPicker({
  type, value, onSelect, onClear, placeholder,
}: {
  type: EntityType | null
  value: SelectedEntity | null
  onSelect: (sel: SelectedEntity) => void
  onClear: () => void
  placeholder?: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<EntityOption[]>([])
  const [loading, setLoading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  useEffect(() => {
    if (!type) return
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const r = await searchEntities(type, query)
        setResults(r)
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => clearTimeout(t)
  }, [query, type])

  if (!type) return null

  if (value) {
    return (
      <div className={`${inputCls} flex items-center justify-between bg-gray-50`}>
        <span className="truncate text-gray-800">{value.name}</span>
        <button type="button" onClick={onClear} className="text-gray-400 hover:text-gray-600 ml-2 shrink-0">
          <X className="w-3 h-3" />
        </button>
      </div>
    )
  }

  return (
    <div ref={ref} className="relative">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        className={`${inputCls} pl-7`}
        placeholder={placeholder ?? `Buscar ${ENTITY_META[type].label.toLowerCase()}...`}
      />
      {open && (
        <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-44 overflow-y-auto">
          {loading && <p className="px-3 py-2 text-[10px] text-gray-400">Buscando...</p>}
          {!loading && results.length === 0 && (
            <p className="px-3 py-2 text-[10px] text-gray-400">{query ? 'Sin resultados' : 'Empieza a escribir...'}</p>
          )}
          {!loading && results.map(r => (
            <button key={r.id} type="button"
              onClick={() => { onSelect({ type, id: r.id, name: r.name }); setOpen(false); setQuery('') }}
              className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 transition-colors">
              <span className="font-medium text-gray-800">{r.name}</span>
              {r.email && <span className="text-gray-400 ml-1.5 text-[10px]">· {r.email}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function TaskFormModal({
  profiles, currentUserId, defaultLeadId, defaultContactId, defaultCompanyId, defaultDealId, suggestedContacts, onClose,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('09:00')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [taskType, setTaskType] = useState<TaskType>('follow_up')
  const [assignedTo, setAssignedTo] = useState<string>('')
  const [collaboratorIds, setCollaboratorIds] = useState<string[]>([])

  const initialPrimaryType: EntityType | null =
    defaultLeadId ? 'lead' :
    defaultContactId ? 'contact' :
    defaultCompanyId ? 'company' :
    defaultDealId ? 'deal' : null

  const [primaryType, setPrimaryType] = useState<EntityType | null>(initialPrimaryType)
  const [primaryEntity, setPrimaryEntity] = useState<SelectedEntity | null>(
    initialPrimaryType
      ? { type: initialPrimaryType, id: (defaultLeadId || defaultContactId || defaultCompanyId || defaultDealId)!, name: 'Pre-seleccionado' }
      : null
  )

  const [personType, setPersonType] = useState<'lead' | 'contact' | null>(null)
  const [personEntity, setPersonEntity] = useState<SelectedEntity | null>(null)

  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const showPersonPicker = primaryType === 'company' || primaryType === 'deal'

  // Exclude current user — "Yo" already represents them
  const otherProfiles = useMemo(
    () => profiles.filter(p => p.id !== currentUserId),
    [profiles, currentUserId]
  )

  function changePrimaryType(t: EntityType | null) {
    setPrimaryType(t)
    setPrimaryEntity(null)
    if (t !== 'company' && t !== 'deal') {
      setPersonType(null)
      setPersonEntity(null)
    }
  }

  function changePersonType(t: 'lead' | 'contact' | null) {
    setPersonType(t)
    setPersonEntity(null)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) { setError('El título es requerido'); return }
    setError(null)

    const due = dueDate ? new Date(`${dueDate}T${dueTime}:00`).toISOString() : null

    let related_lead_id    : string | null = null
    let related_contact_id : string | null = null
    let related_company_id : string | null = null
    let related_deal_id    : string | null = null

    if (primaryEntity) {
      if (primaryEntity.type === 'lead')    related_lead_id    = primaryEntity.id
      if (primaryEntity.type === 'contact') related_contact_id = primaryEntity.id
      if (primaryEntity.type === 'company') related_company_id = primaryEntity.id
      if (primaryEntity.type === 'deal')    related_deal_id    = primaryEntity.id
    }
    if (personEntity) {
      if (personEntity.type === 'lead')    related_lead_id    = personEntity.id
      if (personEntity.type === 'contact') related_contact_id = personEntity.id
    }

    startTransition(async () => {
      const res = await createTask({
        title: title.trim(),
        description: description.trim() || null,
        due_date: due,
        priority,
        task_type: taskType,
        assigned_to: assignedTo || null,
        collaborator_ids: collaboratorIds,
        related_lead_id,
        related_contact_id,
        related_company_id,
        related_deal_id,
      })
      if (res.error) { setError(res.error); return }
      onClose()
      router.refresh()
    })
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-900">Nueva tarea</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>

        {error && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Título *</label>
            <input value={title} onChange={e => setTitle(e.target.value)}
              className={inputCls} placeholder="Llamar a Juan para confirmar reunión" />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Descripción</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)}
              className={`${inputCls} resize-none`} rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Fecha</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Hora</label>
              <input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Tipo</label>
            <div className="flex flex-wrap gap-1.5">
              {TASK_TYPES.map(t => (
                <button key={t} type="button" onClick={() => setTaskType(t)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                    taskType === t ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}>
                  {TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Prioridad</label>
            <div className="flex gap-1.5">
              {TASK_PRIORITIES.map(p => (
                <button key={p} type="button" onClick={() => setPriority(p)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                    priority === p ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}>
                  {PRIORITY_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Primary entity */}
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Vincular a</label>
            <div className="flex gap-1.5 mb-2 flex-wrap">
              <button type="button" onClick={() => changePrimaryType(null)}
                className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                  primaryType === null ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}>
                Ninguno
              </button>
              {(['lead', 'contact', 'company', 'deal'] as EntityType[]).map(t => {
                const meta = ENTITY_META[t]
                const Icon = meta.icon
                return (
                  <button key={t} type="button" onClick={() => changePrimaryType(t)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                      primaryType === t ? meta.color : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    <Icon className="w-2.5 h-2.5" />
                    {meta.label}
                  </button>
                )
              })}
            </div>

            {primaryType && (
              <EntityPicker
                type={primaryType}
                value={primaryEntity}
                onSelect={setPrimaryEntity}
                onClear={() => setPrimaryEntity(null)}
              />
            )}
          </div>

          {/* Secondary person (only for company/deal) */}
          {showPersonPicker && primaryEntity && (
            <div className="pl-3 border-l-2 border-violet-100">
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">
                Persona específica (opcional)
              </label>
              <p className="text-[10px] text-gray-400 mb-1.5">Si la tarea requiere contactar a alguien</p>
              <div className="flex gap-1.5 mb-2">
                <button type="button" onClick={() => changePersonType(null)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                    personType === null ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}>
                  Ninguna
                </button>
                <button type="button" onClick={() => changePersonType('lead')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                    personType === 'lead' ? ENTITY_META.lead.color : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}>
                  <User className="w-2.5 h-2.5" />
                  Lead
                </button>
                <button type="button" onClick={() => changePersonType('contact')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                    personType === 'contact' ? ENTITY_META.contact.color : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                  }`}>
                  <UserCheck className="w-2.5 h-2.5" />
                  Contacto
                </button>
              </div>

              {personType === 'contact' && suggestedContacts && suggestedContacts.length > 0 && (
                <div className="mb-2">
                  <p className="text-[9px] text-gray-400 uppercase tracking-wide mb-1">Contactos de la empresa</p>
                  <div className="flex flex-wrap gap-1">
                    {suggestedContacts.map(c => {
                      const active = personEntity?.type === 'contact' && personEntity.id === c.id
                      return (
                        <button key={c.id} type="button"
                          onClick={() => setPersonEntity(active ? null : { type: 'contact', id: c.id, name: c.name })}
                          className={`px-2 py-0.5 text-[10px] rounded-full border transition-colors ${
                            active
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                          }`}>
                          {active ? '✓ ' : ''}{c.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {personType && (
                <EntityPicker
                  type={personType}
                  value={personEntity}
                  onSelect={setPersonEntity}
                  onClear={() => setPersonEntity(null)}
                />
              )}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Asignar a</label>
            <select value={assignedTo} onChange={e => setAssignedTo(e.target.value)}
              className={`${inputCls} bg-white`}>
              <option value="">Yo</option>
              {otherProfiles.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Invitar colaboradores (opcional)</label>
            <div className="flex flex-wrap gap-1.5">
              {profiles
                .filter(p => p.id !== (assignedTo || currentUserId))
                .map(p => {
                  const active = collaboratorIds.includes(p.id)
                  return (
                    <button key={p.id} type="button"
                      onClick={() => setCollaboratorIds(prev =>
                        active ? prev.filter(i => i !== p.id) : [...prev, p.id]
                      )}
                      className={`px-2.5 py-1 text-[11px] rounded-full border transition-colors ${
                        active
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                      }`}>
                      {active ? '✓ ' : ''}{p.full_name}
                    </button>
                  )
                })}
            </div>
            {collaboratorIds.length > 0 && (
              <p className="text-[10px] text-gray-400 mt-1">{collaboratorIds.length} invitado{collaboratorIds.length !== 1 ? 's' : ''}</p>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={isPending}
              className="flex-1 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
              {isPending ? 'Creando...' : 'Crear tarea'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
