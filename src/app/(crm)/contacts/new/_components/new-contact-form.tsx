'use client'

import { useState, useTransition, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createContact } from '@/lib/contacts/actions'
import { searchCompanies, createCompany } from '@/lib/companies/actions'
import { Search, X, Plus } from 'lucide-react'

interface Profile { id: string; full_name: string | null }
interface CompanyHit { id: string; name: string; industry: string | null }

const inputCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors text-gray-900 placeholder:text-gray-400"
const selectCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors bg-white text-gray-900"

function Field({ label, required, children, error }: {
  label: string; required?: boolean; children: React.ReactNode; error?: string
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-[10px] text-red-500 mt-0.5">{error}</p>}
    </div>
  )
}

function CompanySearch({ value, onChange }: {
  value: { id: string; name: string } | null
  onChange: (c: { id: string; name: string } | null) => void
}) {
  const [query, setQuery]       = useState(value?.name ?? '')
  const [results, setResults]   = useState<CompanyHit[]>([])
  const [open, setOpen]         = useState(false)
  const [loading, setLoading]   = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName]   = useState('')
  const [creating, setCreating] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wrapRef = useRef<HTMLDivElement>(null)

  const search = useCallback((q: string) => {
    clearTimeout(debounceRef.current)
    if (q.length < 2) { setResults([]); setOpen(false); return }
    setLoading(true)
    debounceRef.current = setTimeout(async () => {
      const res = await searchCompanies(q)
      setResults(res)
      setOpen(true)
      setLoading(false)
    }, 300)
  }, [])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function select(c: CompanyHit) {
    onChange({ id: c.id, name: c.name })
    setQuery(c.name)
    setOpen(false)
  }

  function clear() {
    onChange(null)
    setQuery('')
    setResults([])
  }

  async function handleCreate() {
    if (!newName.trim()) return
    setCreating(true)
    try {
      const result = await createCompany({ name: newName.trim() })
      if (result.errors) return
      if (result.id) {
        onChange({ id: result.id, name: newName.trim() })
        setQuery(newName.trim())
        setShowCreate(false)
        setOpen(false)
      }
    } finally {
      setCreating(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" />
        <input
          className="w-full text-sm pl-8 pr-8 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors text-gray-900 placeholder:text-gray-400"
          placeholder="Buscar empresa..."
          value={query}
          onChange={e => { setQuery(e.target.value); search(e.target.value) }}
          onFocus={() => { if (results.length) setOpen(true) }}
        />
        {query && (
          <button type="button" onClick={clear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {value && (
        <div className="mt-1.5 flex items-center gap-2 px-2.5 py-1.5 bg-violet-50 rounded-lg">
          <span className="text-xs font-medium text-violet-700">{value.name}</span>
          <button type="button" onClick={clear} className="ml-auto text-violet-300 hover:text-violet-500">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {open && (results.length > 0 || !loading) && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          {loading && (
            <p className="px-3 py-2 text-xs text-gray-400">Buscando...</p>
          )}
          {!loading && results.length === 0 && query.length >= 2 && (
            <p className="px-3 py-2 text-xs text-gray-400">Sin resultados para "{query}"</p>
          )}
          {results.map(c => (
            <button key={c.id} type="button" onClick={() => select(c)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 text-left">
              <div className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center text-[9px] font-bold text-gray-500 shrink-0">
                {c.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-medium text-gray-700">{c.name}</p>
                {c.industry && <p className="text-[10px] text-gray-400">{c.industry}</p>}
              </div>
            </button>
          ))}
          <div className="border-t border-gray-100">
            {!showCreate ? (
              <button type="button" onClick={() => { setShowCreate(true); setNewName(query) }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-violet-600 hover:bg-violet-50">
                <Plus className="w-3.5 h-3.5" />
                Crear empresa nueva
              </button>
            ) : (
              <div className="p-3 space-y-2">
                <input
                  autoFocus
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400"
                  placeholder="Nombre de la empresa"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={handleCreate} disabled={creating}
                    className="px-3 py-1.5 text-xs text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
                    {creating ? 'Creando...' : 'Crear'}
                  </button>
                  <button type="button" onClick={() => setShowCreate(false)}
                    className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function NewContactForm({ profiles }: { profiles: Profile[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [company, setCompany] = useState<{ id: string; name: string } | null>(null)

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    job_title: '',
    department: '',
    is_primary_contact: false,
    assigned_to: '',
    notes: '',
    created_at: '',
  })

  function set(field: string, value: string | boolean) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(e => { const n = { ...e }; delete n[field]; return n })
  }

  function validate() {
    const e: Record<string, string> = {}
    if (!form.full_name.trim()) e.full_name = 'El nombre es requerido'
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Email inválido'
    if (form.phone && !/^\+?[0-9\s\-()]{7,20}$/.test(form.phone))
      e.phone = 'Formato inválido'
    return e
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    startTransition(async () => {
      try {
        const result = await createContact({
          first_name:         form.full_name.trim(),
          last_name:          null,
          email:              form.email.trim() || null,
          phone:              form.phone.trim() || null,
          job_title:          form.job_title.trim() || null,
          department:         form.department.trim() || null,
          company_id:         company?.id ?? null,
          is_primary_contact: form.is_primary_contact,
          assigned_to:        form.assigned_to || null,
          notes:              form.notes.trim() || null,
          created_at:         form.created_at || null,
        })
        router.push(`/contacts/${result.id}`)
      } catch (err) {
        setErrors({ _: err instanceof Error ? err.message : 'Error al crear el contacto' })
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
      {errors._ && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          <p className="text-xs text-red-600">{errors._}</p>
        </div>
      )}

      <Field label="Nombre completo" required error={errors.full_name}>
        <input className={inputCls} placeholder="Ana García" value={form.full_name}
          onChange={e => set('full_name', e.target.value)} />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" error={errors.email}>
          <input className={inputCls} type="email" placeholder="ana@empresa.com" value={form.email}
            onChange={e => set('email', e.target.value)} />
        </Field>
        <Field label="Teléfono" error={errors.phone}>
          <input className={inputCls} placeholder="+573001234567" value={form.phone}
            onChange={e => set('phone', e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Cargo">
          <input className={inputCls} placeholder="Gerente de RRHH" value={form.job_title}
            onChange={e => set('job_title', e.target.value)} />
        </Field>
        <Field label="Departamento">
          <input className={inputCls} placeholder="Recursos Humanos" value={form.department}
            onChange={e => set('department', e.target.value)} />
        </Field>
      </div>

      <Field label="Empresa">
        <CompanySearch value={company} onChange={setCompany} />
      </Field>

      <Field label="Asignar a">
        <select className={selectCls} value={form.assigned_to}
          onChange={e => set('assigned_to', e.target.value)}>
          <option value="">Sin asignar</option>
          {profiles.map(p => (
            <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>
          ))}
        </select>
      </Field>

      <div className="flex items-center gap-2.5">
        <input type="checkbox" id="is_primary" checked={form.is_primary_contact}
          onChange={e => set('is_primary_contact', e.target.checked)}
          className="w-4 h-4 rounded accent-violet-600" />
        <label htmlFor="is_primary" className="text-sm text-gray-600 cursor-pointer">
          Contacto principal de la empresa
        </label>
      </div>

      <Field label="Notas">
        <textarea className={`${inputCls} resize-none`} rows={3}
          placeholder="Contexto, observaciones..." value={form.notes}
          onChange={e => set('notes', e.target.value)} />
      </Field>

      <Field label="Fecha de creación (opcional)">
        <input type="datetime-local" className={inputCls}
          value={form.created_at}
          onChange={e => set('created_at', e.target.value)} />
        <p className="text-[10px] text-gray-400 mt-0.5">Déjalo vacío para usar la fecha/hora actual.</p>
      </Field>

      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          {isPending ? 'Creando...' : 'Crear contacto'}
        </button>
        <button type="button" onClick={() => router.back()}
          className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 border border-gray-200 hover:border-gray-300 rounded-lg transition-colors">
          Cancelar
        </button>
      </div>
    </form>
  )
}
