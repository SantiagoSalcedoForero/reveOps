'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createCompany } from '@/lib/companies/actions'
import { CountryPicker } from '@/components/ui/country-picker'

const INDUSTRIES = [
  { value: 'construcción',            label: 'Construcción' },
  { value: 'energía',                 label: 'Energía' },
  { value: 'manufactura',             label: 'Manufactura' },
  { value: 'transporte',              label: 'Transporte' },
  { value: 'portuaria',               label: 'Portuaria' },
  { value: 'agroindustria',           label: 'Agroindustria' },
  { value: 'financiera',              label: 'Financiera' },
  { value: 'telecomunicaciones',      label: 'Telecomunicaciones' },
  { value: 'salud y laboratorios',    label: 'Salud y laboratorios' },
  { value: 'minería',                 label: 'Minería' },
  { value: 'hidrocarburos',           label: 'Hidrocarburos' },
  { value: 'seguridad y vigilancia',  label: 'Seguridad y vigilancia' },
  { value: 'otro',                    label: 'Otro' },
]

const SIZE_RANGES = [
  { value: '1-9',     label: '1 – 9' },
  { value: '10-50',   label: '10 – 50' },
  { value: '51-100',  label: '51 – 100' },
  { value: '101-250', label: '101 – 250' },
  { value: '250+',    label: '250+' },
]

interface Profile { id: string; full_name: string | null }

const inputCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors text-gray-900 placeholder:text-gray-400"
const selectCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors bg-white text-gray-900"

function Field({ label, required, children, error, hint }: {
  label: string; required?: boolean; children: React.ReactNode; error?: string; hint?: string
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
        {hint && <span className="ml-1.5 text-gray-400 font-normal">{hint}</span>}
      </label>
      {children}
      {error && <p className="text-[10px] text-red-500 mt-0.5">{error}</p>}
    </div>
  )
}

export function NewCompanyForm({ profiles }: { profiles: Profile[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [form, setForm] = useState({
    name: '',
    domain: '',
    industry: '',
    size_range: '',
    country: 'Colombia',
    city: '',
    website: '',
    nit: '',
    assigned_to: '',
    notes: '',
    created_at: '',
  })

  function set(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(e => { const n = { ...e }; delete n[field]; return n })
  }

  function validate() {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = 'El nombre es requerido'
    if (form.website && !/^https?:\/\/.+/.test(form.website))
      e.website = 'URL inválida (debe empezar con https://)'
    return e
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    startTransition(async () => {
      try {
        const result = await createCompany({
          name:        form.name.trim(),
          domain:      form.domain.trim() || null,
          industry:    form.industry || null,
          size_range:  form.size_range || null,
          country:     form.country.trim() || null,
          city:        form.city.trim() || null,
          website:     form.website.trim() || null,
          nit:         form.nit.trim() || null,
          assigned_to: form.assigned_to || null,
          notes:       form.notes.trim() || null,
          created_at:  form.created_at || null,
        })
        if (result.errors) {
          setErrors(result.errors)
          return
        }
        router.push(`/companies/${result.id}`)
      } catch (err) {
        setErrors({ _: err instanceof Error ? err.message : 'Error al crear la empresa' })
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

      {/* Name & domain */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Nombre" required error={errors.name}>
          <input className={inputCls} placeholder="Empresa S.A.S." value={form.name}
            onChange={e => set('name', e.target.value)} />
        </Field>
        <Field label="Dominio" hint="sin https://" error={errors.domain}>
          <input className={inputCls} placeholder="empresa.com" value={form.domain}
            onChange={e => set('domain', e.target.value)} />
        </Field>
      </div>

      {/* Industry & size */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Industria">
          <select className={selectCls} value={form.industry}
            onChange={e => set('industry', e.target.value)}>
            <option value="">Seleccionar...</option>
            {INDUSTRIES.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
          </select>
        </Field>
        <Field label="Tamaño">
          <select className={selectCls} value={form.size_range}
            onChange={e => set('size_range', e.target.value)}>
            <option value="">Seleccionar...</option>
            {SIZE_RANGES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      {/* Country & city */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="País">
          <CountryPicker value={form.country || null} onChange={v => set('country', v ?? '')} />
        </Field>
        <Field label="Ciudad">
          <input className={inputCls} placeholder="Bogotá" value={form.city}
            onChange={e => set('city', e.target.value)} />
        </Field>
      </div>

      {/* Website & NIT */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Sitio web" error={errors.website}>
          <input className={inputCls} placeholder="https://empresa.com" value={form.website}
            onChange={e => set('website', e.target.value)} />
        </Field>
        <Field label="NIT">
          <input className={inputCls} placeholder="900.123.456-7" value={form.nit}
            onChange={e => set('nit', e.target.value)} />
        </Field>
      </div>

      {/* Assigned to */}
      <Field label="Asignar a">
        <select className={selectCls} value={form.assigned_to}
          onChange={e => set('assigned_to', e.target.value)}>
          <option value="">Sin asignar</option>
          {profiles.map(p => (
            <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>
          ))}
        </select>
      </Field>

      {/* Notes */}
      <Field label="Notas">
        <textarea className={`${inputCls} resize-none`} rows={3}
          placeholder="Contexto, observaciones..." value={form.notes}
          onChange={e => set('notes', e.target.value)} />
      </Field>

      {/* Custom created_at */}
      <Field label="Fecha de creación (opcional)">
        <input type="datetime-local" className={inputCls}
          value={form.created_at}
          onChange={e => set('created_at', e.target.value)} />
        <p className="text-[10px] text-gray-400 mt-0.5">Déjalo vacío para usar la fecha/hora actual.</p>
      </Field>

      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          {isPending ? 'Creando...' : 'Crear empresa'}
        </button>
        <button type="button" onClick={() => router.back()}
          className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 border border-gray-200 hover:border-gray-300 rounded-lg transition-colors">
          Cancelar
        </button>
      </div>
    </form>
  )
}
