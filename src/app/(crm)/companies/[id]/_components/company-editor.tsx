'use client'

import { useTransition, useState } from 'react'
import { updateCompany, type CompanyFormData } from '@/lib/companies/actions'
import { CountryPicker } from '@/components/ui/country-picker'

interface Props {
  companyId: string
  initial: CompanyFormData
}

const INDUSTRY_OPTIONS: { value: string; label: string }[] = [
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

const SIZE_OPTIONS: { value: string; label: string }[] = [
  { value: '1-9',     label: '1 – 9' },
  { value: '10-50',   label: '10 – 50' },
  { value: '51-100',  label: '51 – 100' },
  { value: '101-250', label: '101 – 250' },
  { value: '250+',    label: '250+' },
]

function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function CompanyEditor({ companyId, initial }: Props) {
  const [isPending, startTransition] = useTransition()
  const [errors, setErrors]   = useState<Record<string, string>>({})
  const [saved, setSaved]     = useState(false)
  const [country, setCountry] = useState<string | null>(initial.country ?? null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const data: CompanyFormData = {
      name:       fd.get('name') as string,
      industry:   (fd.get('industry') as string) || null,
      size_range: (fd.get('size_range') as string) || null,
      city:       (fd.get('city') as string) || null,
      country:    country ?? null,
      website:    (fd.get('website') as string) || null,
      nit:        (fd.get('nit') as string) || null,
      notes:      (fd.get('notes') as string) || null,
      created_at: (fd.get('created_at') as string) || null,
    }
    startTransition(async () => {
      const result = await updateCompany(companyId, data)
      if (result.errors) {
        setErrors(result.errors)
      } else {
        setErrors({})
        setSaved(true)
        setTimeout(() => setSaved(false), 2500)
      }
    })
  }

  function field(name: string, label: string, type: 'text' | 'url' = 'text', defaultValue?: string | null) {
    return (
      <div>
        <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</label>
        <input
          name={name}
          type={type}
          defaultValue={defaultValue ?? ''}
          className={`w-full text-xs px-2.5 py-1.5 border rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900 placeholder:text-gray-400
            ${errors[name] ? 'border-red-300' : 'border-gray-200'}`}
        />
        {errors[name] && <p className="text-[10px] text-red-500 mt-0.5">{errors[name]}</p>}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {errors._ && (
        <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{errors._}</p>
      )}

      {field('name', 'Nombre', 'text', initial.name)}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Industria</label>
          <select
            name="industry"
            defaultValue={initial.industry ?? ''}
            className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 bg-white text-gray-900"
          >
            <option value="">Sin industria</option>
            {INDUSTRY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Tamaño</label>
          <select
            name="size_range"
            defaultValue={initial.size_range ?? ''}
            className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 bg-white text-gray-900"
          >
            <option value="">Sin especificar</option>
            {SIZE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">País</label>
          <CountryPicker value={country} onChange={setCountry} />
        </div>
        {field('city', 'Ciudad', 'text', initial.city)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {field('nit', 'NIT', 'text', initial.nit)}
        <div />
      </div>

      {field('website', 'Sitio web', 'url', initial.website)}

      <div>
        <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Notas</label>
        <textarea
          name="notes"
          defaultValue={initial.notes ?? ''}
          rows={4}
          className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 resize-none text-gray-900 placeholder:text-gray-400"
        />
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Fecha de creación</label>
        <input
          name="created_at"
          type="datetime-local"
          defaultValue={toLocalInputValue(initial.created_at as string | null | undefined)}
          className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900"
        />
        <p className="text-[10px] text-gray-400 mt-0.5">Déjalo vacío para mantener la actual.</p>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={isPending}
          className="px-4 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors"
        >
          {isPending ? 'Guardando...' : 'Guardar cambios'}
        </button>
        {saved && <span className="text-xs text-violet-500">Guardado</span>}
      </div>
    </form>
  )
}
