'use client'

import { useState, useRef, useTransition, useCallback } from 'react'
import { updateLead } from '@/lib/leads/actions'

interface Profile { id: string; full_name: string | null }

interface LeadData {
  id: string
  first_name: string | null
  last_name: string | null   // kept for reading existing data; always saved as null going forward
  email: string | null
  phone: string | null
  company_name: string | null
  job_title: string | null
  industry: string | null
  numero_trabajadores: string | null
  has_contractors: boolean | null
  source: string | null
  assigned_to: string | null
  created_at: string | null
}

const INDUSTRIES = [
  'construcción', 'energía', 'manufactura', 'transporte',
  'portuaria', 'agroindustria',
  'financiera', 'telecomunicaciones', 'salud y laboratorios',
  'minería', 'hidrocarburos', 'seguridad y vigilancia', 'otro',
]
const EMPLOYEE_COUNTS: { value: string; label: string }[] = [
  { value: '1-9',     label: '1 – 9' },
  { value: '10-50',   label: '10 – 50' },
  { value: '51-100',  label: '51 – 100' },
  { value: '101-250', label: '101 – 250' },
  { value: '250+',    label: '250+' },
]
const SOURCES = [
  { value: 'seo', label: 'SEO' },
  { value: 'seo_descarga', label: 'SEO Descarga' },
  { value: 'google_ads', label: 'Google Ads' },
  { value: 'referral', label: 'Referido' },
  { value: 'whatsapp_bot', label: 'WhatsApp Bot' },
  { value: 'direct', label: 'Directo' },
  { value: 'social', label: 'Social' },
]

type SavedKey = string | null

function useInlineSave(leadId: string) {
  const [, startTransition] = useTransition()
  const [savedKey, setSavedKey] = useState<SavedKey>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const save = useCallback((field: string, value: unknown) => {
    startTransition(async () => {
      await updateLead(leadId, { [field]: value } as Parameters<typeof updateLead>[1])
      clearTimeout(timerRef.current)
      setSavedKey(field)
      timerRef.current = setTimeout(() => setSavedKey(null), 2000)
    })
  }, [leadId])

  return { save, savedKey }
}

function InlineText({ label, value, field, leadId, save, savedKey, placeholder }: {
  label: string; value: string | null; field: string; leadId: string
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
    <div className="flex flex-col gap-0.5 group">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none focus:border-violet-500 w-full text-gray-900 placeholder:text-gray-400"
          placeholder={placeholder}
        />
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

function InlineSelect({ label, value, field, options, save, savedKey, nullable = true }: {
  label: string; value: string | null; field: string
  options: { value: string; label: string }[]
  save: (field: string, value: string | null) => void
  savedKey: SavedKey; nullable?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const displayed = options.find(o => o.value === value)?.label ?? value ?? '—'

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value || null
    save(field, val)
    setEditing(false)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') setEditing(false)
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      {editing ? (
        <select autoFocus value={value ?? ''} onChange={handleChange} onBlur={() => setEditing(false)} onKeyDown={onKeyDown}
          className="text-xs px-2 py-1 border border-violet-300 rounded-md outline-none focus:border-violet-500 bg-white text-gray-900">
          {nullable && <option value="">—</option>}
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
  label: string; value: boolean | null; field: string
  save: (field: string, value: boolean) => void
  savedKey: SavedKey
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
      <label className="flex items-center gap-2 cursor-pointer px-2 py-1 -mx-2 rounded-md hover:bg-violet-50 transition-colors w-fit">
        <input type="checkbox" checked={value ?? false}
          onChange={e => save(field, e.target.checked)}
          className="w-3.5 h-3.5 accent-violet-600" />
        <span className="text-xs text-gray-700">{value ? 'Sí' : 'No'}</span>
        {savedKey === field && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
      </label>
    </div>
  )
}

function InlineFullName({ lead, savedKey }: { lead: LeadData; savedKey: SavedKey }) {
  const [, startTransition] = useTransition()
  const currentValue = [lead.first_name, lead.last_name].filter(Boolean).join(' ')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(currentValue)

  function commit() {
    const val = draft.trim()
    if (val && val !== currentValue) {
      startTransition(async () => {
        await updateLead(lead.id, { first_name: val, last_name: null })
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
          placeholder="Juan Pérez" />
      ) : (
        <button type="button" onClick={() => { setDraft(currentValue); setEditing(true) }}
          className="text-xs text-left text-gray-700 hover:text-violet-600 hover:bg-violet-50 px-2 py-1 rounded-md -mx-2 transition-colors min-h-[26px] flex items-center gap-1.5">
          {currentValue || <span className="text-gray-300">Juan Pérez</span>}
          {savedKey === 'first_name' && <span className="text-[9px] text-violet-500 font-medium">✓ Guardado</span>}
        </button>
      )}
    </div>
  )
}

export function LeadEditor({ lead, profiles }: { lead: LeadData; profiles: Profile[] }) {
  const { save, savedKey } = useInlineSave(lead.id)

  const sourceOptions = SOURCES
  const industryOptions = INDUSTRIES.map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))
  const employeeOptions = EMPLOYEE_COUNTS
  const profileOptions  = profiles.map(p => ({ value: p.id, label: p.full_name ?? p.id }))

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
        Información de contacto
        <span className="ml-2 text-[9px] font-normal text-gray-300 normal-case">Clic para editar</span>
      </h2>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        <InlineFullName lead={lead} savedKey={savedKey} />
        <InlineText label="Email"    field="email"        value={lead.email}        leadId={lead.id} save={save} savedKey={savedKey} placeholder="email@empresa.com" />
        <InlineText label="Teléfono" field="phone"        value={lead.phone}        leadId={lead.id} save={save} savedKey={savedKey} placeholder="+57..." />
        <InlineText label="Empresa"  field="company_name" value={lead.company_name} leadId={lead.id} save={save} savedKey={savedKey} placeholder="Empresa" />
        <InlineText label="Cargo"    field="job_title"    value={lead.job_title}    leadId={lead.id} save={save} savedKey={savedKey} placeholder="Cargo" />
        <InlineSelect label="Industria"  field="industry"       value={lead.industry}       options={industryOptions} save={save} savedKey={savedKey} />
        <InlineSelect label="Empleados"  field="numero_trabajadores" value={lead.numero_trabajadores} options={employeeOptions} save={save} savedKey={savedKey} />
        <InlineSelect label="Canal"      field="source"         value={lead.source}         options={sourceOptions}   save={save} savedKey={savedKey} />
        <InlineSelect label="Asignado a" field="assigned_to"    value={lead.assigned_to}    options={profileOptions}  save={save} savedKey={savedKey} />
        <InlineDate   label="Fecha de creación" field="created_at" value={lead.created_at} save={save} savedKey={savedKey} />
        <InlineCheckbox label="Tiene contratistas" field="has_contractors" value={lead.has_contractors} save={save} savedKey={savedKey} />
      </div>
    </div>
  )
}
