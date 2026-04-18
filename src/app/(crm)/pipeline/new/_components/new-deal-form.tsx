'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createDeal } from '@/lib/pipeline/actions'
import { SUBSCRIPTION_PERIOD_LABELS, ITEM_TYPE_LABELS, type SubscriptionPeriod, type QuotationItemType } from '@/lib/pipeline/types'
import { Upload, X, FileText, Search } from 'lucide-react'

interface Company { id: string; name: string; nit: string | null }
interface Contact { id: string; first_name: string; last_name: string | null }

type Currency = 'COP' | 'USD'

interface Props {
  companies: Company[]
  preselectedCompanyId?: string
  exchangeRate?: number
}

export function NewDealForm({ companies, preselectedCompanyId, exchangeRate = 4200 }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [name, setName]                       = useState('')
  const [companyId, setCompanyId]             = useState(preselectedCompanyId ?? '')
  const [companySearch, setCompanySearch]     = useState('')
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false)
  const [contactId, setContactId]             = useState('')
  const [contacts, setContacts]               = useState<Contact[]>([])
  const [closeDate, setCloseDate]             = useState('')
  const [notes, setNotes]                     = useState('')

  type Item = {
    name: string
    item_type: QuotationItemType
    amount: string
    currency: 'COP' | 'USD'
    subscription_period: SubscriptionPeriod
  }
  const [items, setItems] = useState<Item[]>([
    { name: 'Suscripción SaaS', item_type: 'subscription_saas', amount: '', currency: 'COP', subscription_period: 'annual' },
  ])
  const [seats, setSeats] = useState('')

  function updateItem(idx: number, patch: Partial<Item>) {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, ...patch } : it))
  }
  function addItem() {
    setItems(prev => [...prev, { name: '', item_type: 'other', amount: '', currency: 'COP', subscription_period: 'annual' }])
  }
  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }
  // Asegurar una sola "subscription_saas"
  function setItemType(idx: number, type: QuotationItemType) {
    setItems(prev => {
      if (type === 'subscription_saas') {
        // Quitar otra subscription_saas existente (degradarla a 'other')
        return prev.map((it, i) => {
          if (i === idx) return { ...it, item_type: type }
          if (it.item_type === 'subscription_saas') return { ...it, item_type: 'other' }
          return it
        })
      }
      return prev.map((it, i) => i === idx ? { ...it, item_type: type } : it)
    })
  }

  const totalCop = items.reduce((sum, it) => sum + (it.currency === 'COP' ? Number(it.amount.replace(/\D/g, '') || 0) : 0), 0)
  const totalUsd = items.reduce((sum, it) => sum + (it.currency === 'USD' ? Number(it.amount.replace(/\D/g, '') || 0) : 0), 0)
  const [currency, setCurrency]               = useState<Currency>('COP')
  const [quotationDate, setQuotationDate]     = useState(new Date().toISOString().slice(0, 10))
  const [quotationNotes, setQuotationNotes]   = useState('')
  const [file, setFile]                       = useState<File | null>(null)
  const [dragging, setDragging]               = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  const selectedCompany = companies.find(c => c.id === companyId)

  // Filtered companies for search
  const filteredCompanies = useMemo(() => {
    if (!companySearch.trim()) return companies.slice(0, 20)
    const q = companySearch.toLowerCase()
    return companies.filter(c =>
      c.name.toLowerCase().includes(q) || (c.nit && c.nit.toLowerCase().includes(q))
    ).slice(0, 20)
  }, [companies, companySearch])

  // Close dropdown on click outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setCompanyDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Fetch contacts when company changes
  useEffect(() => {
    if (!companyId) { setContacts([]); setContactId(''); return }
    supabase
      .from('contacts')
      .select('id, first_name, last_name')
      .eq('company_id', companyId)
      .then(({ data }) => {
        setContacts((data ?? []) as Contact[])
        setContactId('')
      })
  }, [companyId]) // eslint-disable-line

  function selectCompany(c: Company) {
    setCompanyId(c.id)
    setCompanySearch('')
    setCompanyDropdownOpen(false)
  }

  function clearCompany() {
    setCompanyId('')
    setCompanySearch('')
    setContacts([])
    setContactId('')
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) setFile(f)
  }

  function formatAmountDisplay(raw: string) {
    const n = raw.replace(/\D/g, '')
    return n ? Number(n).toLocaleString('es-CO') : ''
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim())      { setError('El nombre del trato es requerido'); return }
    if (!companyId)         { setError('Selecciona una empresa'); return }
    if (!file)              { setError('Adjunta la cotización inicial'); return }
    if (items.length === 0) { setError('Agrega al menos un item a la cotización'); return }
    for (const it of items) {
      if (!it.name.trim()) { setError('Todos los items deben tener nombre'); return }
      if (!Number(it.amount.replace(/\D/g, ''))) { setError(`El item "${it.name}" no tiene monto`); return }
    }
    if (!quotationDate)     { setError('La fecha de la cotización es requerida'); return }

    startTransition(async () => {
      try {
        setError(null)
        const bytes = new Uint8Array(await file.arrayBuffer())
        let binary = ''
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
        const base64 = btoa(binary)

        // Total en COP (para deal.current_value_cop) — convierte USD → COP con TRM
        const amountCop = items.reduce((sum, it) => {
          const n = Number(it.amount.replace(/\D/g, '') || 0)
          return sum + (it.currency === 'COP' ? n : Math.round(n * exchangeRate))
        }, 0)
        const amountUsd = items.reduce((sum, it) => {
          const n = Number(it.amount.replace(/\D/g, '') || 0)
          return sum + (it.currency === 'USD' ? n : Math.round((n / exchangeRate) * 100) / 100)
        }, 0)

        // El tipo y período del trato se derivan 100% de los items
        const recurring = items.find(it => it.item_type === 'subscription_saas')
        const hasRecurring = items.some(it => it.item_type === 'subscription_saas' || it.item_type === 'addon_monthly')
        const inferredDealType = hasRecurring ? 'subscription' : 'other'
        const inferredPeriod = recurring ? recurring.subscription_period : null

        const deal = await createDeal({
          name:                   name.trim(),
          company_id:             companyId,
          primary_contact_id:     contactId || null,
          expected_close_date:    closeDate || null,
          notes:                  notes || null,
          currency,
          deal_type:              inferredDealType,
          subscription_period:    inferredPeriod,
          subscription_start_date: null,
          quotation_file_base64:  base64,
          quotation_file_name:    file.name,
          quotation_file_mime:    file.type,
          quotation_file_size:    file.size,
          quotation_amount_cop:   amountCop,
          quotation_amount_usd:   amountUsd,
          quotation_currency:     currency,
          quotation_notes:        quotationNotes || null,
          quotation_date:         quotationDate,
          quotation_seats:        seats ? Number(seats) : null,
          quotation_items:        items.map(it => ({
            name: it.name.trim(),
            item_type: it.item_type,
            amount: Number(it.amount.replace(/\D/g, '') || 0),
            currency: it.currency,
            subscription_period: it.item_type === 'subscription_saas' ? it.subscription_period : null,
          })),
        })

        router.push(`/pipeline/${deal.id}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al crear el trato')
      }
    })
  }

  const labelClass = 'block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1'
  const inputClass = 'w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900 placeholder:text-gray-400'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="px-3 py-2 bg-red-50 border border-red-100 rounded-lg text-xs text-red-600">{error}</div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 space-y-4">
        <p className="text-xs font-semibold text-gray-600">Datos del trato</p>

        <div>
          <label className={labelClass}>Nombre del trato *</label>
          <input value={name} onChange={e => setName(e.target.value)} className={inputClass}
            placeholder="Ej. Implementación Verifty — Empresa XYZ" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Company search */}
          <div ref={searchRef}>
            <label className={labelClass}>Empresa *</label>
            {selectedCompany ? (
              <div className={`${inputClass} bg-white flex items-center justify-between`}>
                <span className="truncate">
                  {selectedCompany.name}
                  {selectedCompany.nit && <span className="text-gray-400 ml-1.5">· {selectedCompany.nit}</span>}
                </span>
                <button type="button" onClick={clearCompany} className="text-gray-400 hover:text-gray-600 ml-2 shrink-0">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                <input
                  value={companySearch}
                  onChange={e => { setCompanySearch(e.target.value); setCompanyDropdownOpen(true) }}
                  onFocus={() => setCompanyDropdownOpen(true)}
                  className={`${inputClass} pl-7`}
                  placeholder="Buscar por nombre o NIT..."
                />
                {companyDropdownOpen && filteredCompanies.length > 0 && (
                  <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {filteredCompanies.map(c => (
                      <button key={c.id} type="button" onClick={() => selectCompany(c)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 transition-colors">
                        <span className="font-medium text-gray-800">{c.name}</span>
                        {c.nit && <span className="text-gray-400 ml-1.5">· {c.nit}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {companyDropdownOpen && companySearch && filteredCompanies.length === 0 && (
                  <div className="absolute z-20 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
                    <p className="text-xs text-gray-400">Sin resultados</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Contacto principal</label>
            <select value={contactId} onChange={e => setContactId(e.target.value)}
              disabled={!companyId || contacts.length === 0}
              className={`${inputClass} bg-white disabled:opacity-50`}>
              <option value="">Sin contacto</option>
              {contacts.map(c => (
                <option key={c.id} value={c.id}>
                  {[c.first_name, c.last_name].filter(Boolean).join(' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass}>Fecha de cierre esperada</label>
          <input type="date" value={closeDate} onChange={e => setCloseDate(e.target.value)}
            className={inputClass} />
        </div>

        <div>
          <label className={labelClass}>Notas del trato</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
            className={`${inputClass} resize-none`} placeholder="Contexto del trato..." />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 space-y-4">
        <p className="text-xs font-semibold text-gray-600">Cotización inicial *</p>

        {/* Drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors
            ${dragging ? 'border-violet-400 bg-violet-50' : file ? 'border-green-300 bg-green-50/40' : 'border-gray-200 hover:border-violet-300 hover:bg-gray-50'}`}
        >
          <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx"
            className="hidden" onChange={e => e.target.files?.[0] && setFile(e.target.files[0])} />
          {file ? (
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-green-500" />
              <span className="text-xs font-medium text-gray-700">{file.name}</span>
              <button type="button" onClick={e => { e.stopPropagation(); setFile(null) }}
                className="text-gray-400 hover:text-gray-600 ml-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="w-6 h-6 text-gray-300 mb-2" />
              <p className="text-xs text-gray-400">Arrastra un archivo o haz clic para seleccionar</p>
              <p className="text-[10px] text-gray-300 mt-0.5">PDF, Word, Excel</p>
            </>
          )}
        </div>

        {/* Currency selector */}
        <div>
          <label className={labelClass}>Moneda *</label>
          <div className="flex gap-2">
            {(['COP', 'USD'] as Currency[]).map(c => (
              <button key={c} type="button" onClick={() => setCurrency(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  currency === c
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}>
                {c === 'COP' ? '$ COP' : '$ USD'}
              </button>
            ))}
          </div>
        </div>

        {/* Items de la cotización */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={labelClass}>Items de la cotización *</label>
            <button type="button" onClick={addItem}
              className="text-[11px] font-medium text-violet-600 hover:text-violet-700">
              + Agregar item
            </button>
          </div>
          <div className="space-y-2">
            {items.map((it, idx) => {
              const isRecurring = it.item_type === 'subscription_saas' || it.item_type === 'addon_monthly'
              const hasSubscription = items.some((x, i) => i !== idx && x.item_type === 'subscription_saas')
              return (
                <div key={idx} className="p-3 bg-gray-50/60 border border-gray-200 rounded-lg space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="grid grid-cols-12 gap-2 items-end flex-1">
                      <div className="col-span-6">
                        <label className="text-[9px] font-semibold text-gray-400 uppercase">Nombre</label>
                        <input value={it.name} onChange={e => updateItem(idx, { name: e.target.value })}
                          placeholder="Ej. Setup, Fee anual, Customización..."
                          className={inputClass} />
                      </div>
                      <div className="col-span-4">
                        <label className="text-[9px] font-semibold text-gray-400 uppercase">Tipo</label>
                        <select value={it.item_type} onChange={e => setItemType(idx, e.target.value as QuotationItemType)}
                          className={inputClass}>
                          <option value="subscription_saas" disabled={hasSubscription && it.item_type !== 'subscription_saas'}>{ITEM_TYPE_LABELS.subscription_saas}</option>
                          <option value="addon_monthly">{ITEM_TYPE_LABELS.addon_monthly}</option>
                          <option value="setup">{ITEM_TYPE_LABELS.setup}</option>
                          <option value="implementation">{ITEM_TYPE_LABELS.implementation}</option>
                          <option value="customization">{ITEM_TYPE_LABELS.customization}</option>
                          <option value="other">{ITEM_TYPE_LABELS.other}</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="text-[9px] font-semibold text-gray-400 uppercase">Moneda</label>
                        <select value={it.currency} onChange={e => updateItem(idx, { currency: e.target.value as 'COP' | 'USD' })}
                          className={inputClass}>
                          <option value="COP">COP</option>
                          <option value="USD">USD</option>
                        </select>
                      </div>
                    </div>
                    <button type="button" onClick={() => removeItem(idx)} disabled={items.length === 1}
                      title="Quitar item"
                      className="mt-5 px-1.5 py-1.5 text-gray-400 hover:text-red-500 disabled:opacity-30 shrink-0">✕</button>
                  </div>
                  <div>
                    <label className="text-[9px] font-semibold text-gray-400 uppercase">Monto ({it.currency})</label>
                    <input value={formatAmountDisplay(it.amount)}
                      onChange={e => updateItem(idx, { amount: e.target.value.replace(/\D/g, '') })}
                      className={inputClass}
                      placeholder={it.currency === 'COP' ? 'Ej. 18.500.000' : 'Ej. 4.500'} />
                  </div>
                  {it.item_type === 'subscription_saas' && (
                    <div>
                      <label className="text-[9px] font-semibold text-gray-400 uppercase">Período de suscripción</label>
                      <select value={it.subscription_period}
                        onChange={e => updateItem(idx, { subscription_period: e.target.value as SubscriptionPeriod })}
                        className={inputClass}>
                        {(Object.entries(SUBSCRIPTION_PERIOD_LABELS) as [SubscriptionPeriod, string][]).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {isRecurring && (
                    <p className="text-[10px] text-emerald-600 font-medium">
                      {it.item_type === 'subscription_saas' ? '🔁 Cuenta para ARR' : '🔁 Addon mensual (×12 para ARR)'}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-end gap-4 text-xs pt-1 border-t border-gray-100">
            <span className="text-gray-400">Total:</span>
            {totalCop > 0 && <span className="font-semibold text-gray-700">${totalCop.toLocaleString('es-CO')} COP</span>}
            {totalUsd > 0 && <span className="font-semibold text-gray-700">${totalUsd.toLocaleString('en-US')} USD</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Fecha de la cotización *</label>
            <input type="date" value={quotationDate} onChange={e => setQuotationDate(e.target.value)}
              className={inputClass} />
          </div>
          {items.some(it => it.item_type === 'subscription_saas') && (
            <div>
              <label className={labelClass}>Usuarios cotizados</label>
              <input type="number" min="1" value={seats} onChange={e => setSeats(e.target.value)}
                className={inputClass} placeholder="Ej. 150" />
              <p className="text-[10px] text-gray-400 mt-0.5">Para calcular valor por usuario</p>
            </div>
          )}
        </div>

        <div>
          <label className={labelClass}>Notas de la cotización</label>
          <textarea value={quotationNotes} onChange={e => setQuotationNotes(e.target.value)} rows={2}
            className={`${inputClass} resize-none`} placeholder="Descripción del alcance..." />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()}
          className="flex-1 py-2.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
          Cancelar
        </button>
        <button type="submit" disabled={isPending}
          className="flex-1 py-2.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          {isPending ? 'Creando trato...' : 'Crear trato'}
        </button>
      </div>
    </form>
  )
}
