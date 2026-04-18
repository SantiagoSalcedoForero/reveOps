'use client'

import { useState, useRef, useTransition, useCallback } from 'react'
import { updateContact } from '@/lib/contacts/actions'
import { searchCompanies } from '@/lib/companies/actions'
import { Search, X } from 'lucide-react'

interface Profile { id: string; full_name: string | null }
interface ContactData {
  id: string
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  job_title: string | null
  department: string | null
  is_primary_contact: boolean
  assigned_to: string | null
  company_id: string | null
  company: { id: string; name: string } | null
  created_at: string | null
}

type SavedKey = string | null

function useSave(contactId: string) {
  const [, startTransition] = useTransition()
  const [savedKey, setSavedKey] = useState<SavedKey>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const save = useCallback((field: string, value: unknown) => {
    startTransition(async () => {
      await updateContact(contactId, { [field]: value } as Parameters<typeof updateContact>[1])
      clearTimeout(timerRef.current)
      setSavedKey(field)
      timerRef.current = setTimeout(() => setSavedKey(null), 2000)
    })
  }, [contactId])

  return { save, savedKey }
}

function InlineText({ label, value, field, save, savedKey, placeholder }: {
  label: string; value: string | null; field: string
  save: (field: string, value: string | null) => void
  savedKey: SavedKey; placeholder?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(value ?? '')

  function commit() {
    const val = draft.trim() || null
    if (val !== (value ?? null)) save(field, val)
    setEditing(false)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); commit() }
    if (e.key === 'Escape') { setDraft(value ?? ''); setEditing(false) }
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      {editing ? (
        <input autoFocus value={draft} onChange={e => setDraft(e.target.value)}
          onBlur={commit} onKeyDown={onKeyDown}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none w-full text-gray-900 placeholder:text-gray-400" placeholder={placeholder} />
      ) : (
        <button type="button" onClick={() => setEditing(true)}
          className="text-xs text-left text-gray-700 hover:text-violet-600 hover:bg-violet-50 px-2 py-1 rounded-md -mx-2 transition-colors min-h-[26px] flex items-center gap-1.5">
          {value ?? <span className="text-gray-300">{placeholder ?? '—'}</span>}
          {savedKey === field && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
      )}
    </div>
  )
}

function toLocalInputValue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function InlineDate({ label, value, field, save, savedKey }: {
  label: string; value: string | null; field: string
  save: (field: string, value: string | null) => void
  savedKey: SavedKey
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(toLocalInputValue(value))

  function commit() {
    const iso = draft && !Number.isNaN(Date.parse(draft)) ? new Date(draft).toISOString() : null
    if (iso !== (value ?? null)) save(field, iso)
    setEditing(false)
  }

  return (
    <div className="flex flex-col gap-0.5 group">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      {editing ? (
        <input
          autoFocus
          type="datetime-local"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit() } if (e.key === 'Escape') setEditing(false) }}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none focus:border-violet-500 w-full text-gray-900"
        />
      ) : (
        <button type="button" onClick={() => { setDraft(toLocalInputValue(value)); setEditing(true) }}
          className="text-xs text-left text-gray-700 hover:text-violet-600 hover:bg-violet-50 px-2 py-1 rounded-md -mx-2 transition-colors min-h-[26px] flex items-center gap-1.5">
          {value ? new Date(value).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }) : <span className="text-gray-300">—</span>}
          {savedKey === field && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
      )}
    </div>
  )
}

function InlineSelect({ label, value, field, options, save, savedKey }: {
  label: string; value: string | null; field: string
  options: { value: string; label: string }[]
  save: (field: string, value: string | null) => void
  savedKey: SavedKey
}) {
  const [editing, setEditing] = useState(false)
  const displayed = options.find(o => o.value === value)?.label ?? value ?? '—'

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    save(field, e.target.value || null)
    setEditing(false)
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      {editing ? (
        <select autoFocus value={value ?? ''} onChange={handleChange} onBlur={() => setEditing(false)}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none bg-white text-gray-900">
          <option value="">—</option>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <button type="button" onClick={() => setEditing(true)}
          className="text-xs text-left text-gray-700 hover:text-violet-600 hover:bg-violet-50 px-2 py-1 rounded-md -mx-2 transition-colors min-h-[26px] flex items-center gap-1.5">
          {displayed}
          {savedKey === field && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
      )}
    </div>
  )
}

function InlineCheckbox({ label, value, field, save, savedKey }: {
  label: string; value: boolean; field: string
  save: (field: string, value: boolean) => void
  savedKey: SavedKey
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      <label className="flex items-center gap-2 cursor-pointer px-2 py-1 -mx-2 rounded-md hover:bg-violet-50 transition-colors w-fit">
        <input type="checkbox" checked={value}
          onChange={e => save(field, e.target.checked)}
          className="w-3.5 h-3.5 accent-violet-600" />
        <span className="text-xs text-gray-700">{value ? 'Sí' : 'No'}</span>
        {savedKey === field && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
      </label>
    </div>
  )
}

function InlineCompany({ value, save, savedKey }: {
  value: { id: string; name: string } | null
  save: (field: string, value: string | null) => void
  savedKey: SavedKey
}) {
  const [editing, setEditing]   = useState(false)
  const [query, setQuery]       = useState('')
  const [results, setResults]   = useState<{ id: string; name: string }[]>([])
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  function handleInput(q: string) {
    setQuery(q)
    clearTimeout(debounceRef.current)
    if (q.length < 2) { setResults([]); return }
    debounceRef.current = setTimeout(async () => {
      const res = await searchCompanies(q)
      setResults(res)
    }, 300)
  }

  function select(c: { id: string; name: string }) {
    save('company_id', c.id)
    setEditing(false)
    setQuery('')
    setResults([])
  }

  function clear() {
    save('company_id', null)
  }

  if (editing) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Empresa</span>
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-300" />
          <input autoFocus value={query} onChange={e => handleInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') { setEditing(false); setResults([]) } }}
            className="w-full text-xs pl-7 pr-2 py-1 border border-violet-300 rounded-md outline-none text-gray-900 placeholder:text-gray-400"
            placeholder="Buscar empresa..." />
          {results.length > 0 && (
            <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden">
              {results.map(c => (
                <button key={c.id} type="button" onClick={() => select(c)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-gray-50">
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={() => { setEditing(false); setResults([]) }}
          className="text-[10px] text-gray-400 hover:text-gray-600 mt-1 self-start">
          Cancelar
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Empresa</span>
      <div className="flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-md hover:bg-violet-50 transition-colors group w-fit">
        <button type="button" onClick={() => setEditing(true)}
          className="text-xs text-gray-700 hover:text-violet-600 flex items-center gap-1.5">
          {value?.name ?? <span className="text-gray-300">—</span>}
          {savedKey === 'company_id' && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
        {value && (
          <button type="button" onClick={clear}
            className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-gray-500 transition-opacity">
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  )
}

function InlineFullName({ contact, savedKey }: { contact: ContactData; savedKey: SavedKey }) {
  const [, startTransition] = useTransition()
  const currentValue = [contact.first_name, contact.last_name].filter(Boolean).join(' ')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(currentValue)

  function commit() {
    const val = draft.trim()
    if (val && val !== currentValue) {
      startTransition(async () => {
        await updateContact(contact.id, { first_name: val, last_name: null })
      })
    }
    setEditing(false)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); commit() }
    if (e.key === 'Escape') { setDraft(currentValue); setEditing(false) }
  }

  return (
    <div className="col-span-2 flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Nombre completo</span>
      {editing ? (
        <input autoFocus value={draft} onChange={e => setDraft(e.target.value)}
          onBlur={commit} onKeyDown={onKeyDown}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none focus:border-violet-500 w-full text-gray-900 placeholder:text-gray-400"
          placeholder="Ana García" />
      ) : (
        <button type="button" onClick={() => { setDraft(currentValue); setEditing(true) }}
          className="text-xs text-left text-gray-700 hover:text-violet-600 hover:bg-violet-50 px-2 py-1 rounded-md -mx-2 transition-colors min-h-[26px] flex items-center gap-1.5">
          {currentValue || <span className="text-gray-300">Ana García</span>}
          {savedKey === 'first_name' && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
      )}
    </div>
  )
}

export function ContactEditor({ contact, profiles }: { contact: ContactData; profiles: Profile[] }) {
  const { save, savedKey } = useSave(contact.id)
  const profileOptions = profiles.map(p => ({ value: p.id, label: p.full_name ?? p.id }))

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">
        Información
        <span className="ml-2 font-normal text-gray-300 normal-case">Clic para editar</span>
      </p>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        <InlineFullName contact={contact} savedKey={savedKey} />
        <InlineText label="Email"       field="email"       value={contact.email}       save={save} savedKey={savedKey} placeholder="email@empresa.com" />
        <InlineText label="Teléfono"    field="phone"       value={contact.phone}       save={save} savedKey={savedKey} placeholder="+57..." />
        <InlineText label="Cargo"       field="job_title"   value={contact.job_title}   save={save} savedKey={savedKey} placeholder="Cargo" />
        <InlineText label="Departamento" field="department" value={contact.department}  save={save} savedKey={savedKey} placeholder="Departamento" />
        <InlineCompany value={contact.company} save={save} savedKey={savedKey} />
        <InlineSelect  label="Asignado a" field="assigned_to" value={contact.assigned_to} options={profileOptions} save={save} savedKey={savedKey} />
        <InlineCheckbox label="Contacto principal" field="is_primary_contact" value={contact.is_primary_contact} save={save} savedKey={savedKey} />
        <InlineDate    label="Fecha de creación" field="created_at" value={contact.created_at} save={save} savedKey={savedKey} />
      </div>
    </div>
  )
}
