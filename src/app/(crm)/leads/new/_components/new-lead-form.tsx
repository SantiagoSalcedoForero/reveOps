'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createLead } from '@/lib/leads/actions'
import { useLeadScore } from '@/hooks/use-lead-score'
import { LeadScoreBadge } from '@/components/leads/lead-score-badge'
import {
  NUMERO_TRABAJADORES,
  TRABAJADORES_LABELS,
  NIVEL_RIESGO_ARL,
  RIESGO_LABELS,
  NUMERO_CONTRATISTAS,
  CONTRATISTAS_LABELS,
} from '@/lib/leads/lead-scoring'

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

const SOURCES = [
  { value: 'seo',          label: 'SEO' },
  { value: 'seo_descarga', label: 'SEO Descarga' },
  { value: 'google_ads',   label: 'Google Ads' },
  { value: 'referral',     label: 'Referido' },
  { value: 'whatsapp_bot', label: 'WhatsApp Bot' },
  { value: 'direct',       label: 'Directo' },
  { value: 'social',       label: 'Social' },
]

interface Profile { id: string; full_name: string | null }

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

const inputCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors text-gray-900 placeholder:text-gray-400"
const selectCls = "w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 transition-colors bg-white text-gray-900"

export function NewLeadForm({ profiles }: { profiles: Profile[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    company_name: '',
    job_title: '',
    industry: '',
    numero_trabajadores: '',
    nivel_riesgo_arl: '',
    has_contractors: false,
    numero_contratistas: '',
    source: '',
    notes: '',
    assigned_to: '',
    created_at: '', // empty = usa now() en el server
  })

  const { result: scoreResult } = useLeadScore({
    numeroTrabajadores: form.numero_trabajadores,
    nivelRiesgoArl: form.nivel_riesgo_arl,
    tieneContratistas: form.has_contractors,
    numeroContratistas: form.numero_contratistas,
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
      e.phone = 'Formato inválido (ej: +573001234567)'
    return e
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    startTransition(async () => {
      try {
        const result = await createLead({
          first_name:          form.full_name.trim(),
          last_name:           null,
          email:               form.email.trim() || null,
          phone:               form.phone.trim() || null,
          company_name:        form.company_name.trim() || null,
          job_title:           form.job_title.trim() || null,
          industry:            form.industry || null,
          numero_trabajadores: form.numero_trabajadores || null,
          nivel_riesgo_arl:    form.nivel_riesgo_arl || null,
          has_contractors:     form.has_contractors,
          numero_contratistas: form.has_contractors ? (form.numero_contratistas || null) : null,
          source:              form.source || null,
          notes:               form.notes.trim() || null,
          assigned_to:         form.assigned_to || null,
          created_at:          form.created_at || null,
        })
        router.push(`/leads/${result.id}`)
      } catch (err) {
        setErrors({ _: err instanceof Error ? err.message : 'Error al crear el lead' })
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

      {/* Full name */}
      <Field label="Nombre completo" required error={errors.full_name}>
        <input className={inputCls} placeholder="Juan Pérez" value={form.full_name}
          onChange={e => set('full_name', e.target.value)} />
      </Field>

      {/* Contact */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" error={errors.email}>
          <input className={inputCls} type="email" placeholder="juan@empresa.com" value={form.email}
            onChange={e => set('email', e.target.value)} />
        </Field>
        <Field label="Teléfono" error={errors.phone}>
          <input className={inputCls} placeholder="+573001234567" value={form.phone}
            onChange={e => set('phone', e.target.value)} />
        </Field>
      </div>

      {/* Company & job */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Empresa">
          <input className={inputCls} placeholder="Nombre de empresa" value={form.company_name}
            onChange={e => set('company_name', e.target.value)} />
        </Field>
        <Field label="Cargo">
          <input className={inputCls} placeholder="Director de operaciones" value={form.job_title}
            onChange={e => set('job_title', e.target.value)} />
        </Field>
      </div>

      {/* Industry & source */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Industria">
          <select className={selectCls} value={form.industry}
            onChange={e => set('industry', e.target.value)}>
            <option value="">Seleccionar...</option>
            {INDUSTRIES.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
          </select>
        </Field>
        <Field label="Canal de origen">
          <select className={selectCls} value={form.source}
            onChange={e => set('source', e.target.value)}>
            <option value="">Seleccionar...</option>
            {SOURCES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      {/* Scoring section */}
      <div className="border border-violet-100 bg-violet-50/30 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-900">Calificación del lead</p>
          {scoreResult && (
            <LeadScoreBadge score={scoreResult.score} classification={scoreResult.classification} />
          )}
        </div>

        {/* Numero de trabajadores & Nivel de riesgo ARL */}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Número de trabajadores">
            <select className={selectCls} value={form.numero_trabajadores}
              onChange={e => set('numero_trabajadores', e.target.value)}>
              <option value="">Seleccionar...</option>
              {NUMERO_TRABAJADORES.map(v => (
                <option key={v} value={v}>{TRABAJADORES_LABELS[v]}</option>
              ))}
            </select>
          </Field>
          <Field label="Nivel de riesgo ARL">
            <select className={selectCls} value={form.nivel_riesgo_arl}
              onChange={e => set('nivel_riesgo_arl', e.target.value)}>
              <option value="">Seleccionar...</option>
              {NIVEL_RIESGO_ARL.map(v => (
                <option key={v} value={v}>{RIESGO_LABELS[v]}</option>
              ))}
            </select>
          </Field>
        </div>

        {/* Contratistas */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input type="checkbox" checked={form.has_contractors}
                onChange={e => {
                  set('has_contractors', e.target.checked)
                  if (!e.target.checked) set('numero_contratistas', '')
                }}
                className="w-4 h-4 rounded accent-violet-600" />
              <span className="text-sm text-gray-600">Tiene contratistas</span>
            </label>
          </div>
          {form.has_contractors && (
            <Field label="Cantidad de contratistas">
              <select className={selectCls} value={form.numero_contratistas}
                onChange={e => set('numero_contratistas', e.target.value)}>
                <option value="">Seleccionar...</option>
                {NUMERO_CONTRATISTAS.map(v => (
                  <option key={v} value={v}>{CONTRATISTAS_LABELS[v]}</option>
                ))}
              </select>
            </Field>
          )}
        </div>

        {/* Score breakdown */}
        {scoreResult && (
          <div className="grid grid-cols-4 gap-2 pt-1">
            {[
              { label: 'Trabajadores', value: scoreResult.breakdown.puntosTrabajadores, max: 5 },
              { label: 'Riesgo ARL', value: scoreResult.breakdown.puntosRiesgo, max: 3 },
              { label: 'Contratistas', value: scoreResult.breakdown.puntosContratistas, max: 2 },
              { label: 'Cant. Contrat.', value: scoreResult.breakdown.puntosNumeroContratistas, max: 5 },
            ].map(item => (
              <div key={item.label} className="text-center">
                <p className="text-[10px] text-gray-500">{item.label}</p>
                <p className="text-sm font-bold text-gray-800">{item.value}<span className="text-gray-400 font-normal">/{item.max}</span></p>
              </div>
            ))}
          </div>
        )}

        {scoreResult?.hardStop && (
          <p className="text-[10px] text-gray-500 italic">
            {scoreResult.hardStop === 'vip'
              ? 'Clasificación VIP automática por tener 250+ trabajadores'
              : 'No califica: empresa de menos de 10 empleados sin contratistas significativos (4+)'}
          </p>
        )}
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

      {/* Actions */}
      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          {isPending ? 'Creando...' : 'Crear lead'}
        </button>
        <button type="button" onClick={() => router.back()}
          className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 border border-gray-200 hover:border-gray-300 rounded-lg transition-colors">
          Cancelar
        </button>
      </div>
    </form>
  )
}
