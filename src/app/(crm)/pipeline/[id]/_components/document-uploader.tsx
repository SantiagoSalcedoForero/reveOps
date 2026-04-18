'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ACTIVE_STAGES, STAGE_DOCUMENT_TYPES, STAGE_LABELS } from '@/lib/pipeline/types'
import type { DealStage } from '@/lib/pipeline/types'
import { Upload, X, FileText } from 'lucide-react'

const CONTRACT_DURATIONS = ['3_months', '6_months', '1_year', '2_years', '3_years', '4_years', '5_years'] as const
const DURATION_LABELS: Record<string, string> = {
  '3_months': '3 meses', '6_months': '6 meses', '1_year': '1 año',
  '2_years': '2 años', '3_years': '3 años', '4_years': '4 años', '5_years': '5 años',
}
const PAYMENT_FREQUENCIES = ['monthly', 'quarterly', 'biannual', 'annual', 'one_time'] as const
const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Mensual', quarterly: 'Trimestral', biannual: 'Semestral',
  annual: 'Anual', one_time: 'Pago único',
}
const DOC_TYPE_LABELS: Record<string, string> = {
  quotation: 'Cotización', client_response: 'Respuesta cliente',
  poc_scope: 'Alcance POC', poc_results: 'Resultados POC',
  selection_confirmation: 'Confirmación elección', vendor_form: 'Formulario proveedor',
  contract: 'Contrato', invoice: 'Factura', payment_proof: 'Comprobante de pago',
}

interface Props {
  dealId: string
  stage: DealStage
}

export function DocumentUploader({ dealId, stage }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [file, setFile]   = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Allowed stages: current stage and all previous (stages the deal has already passed through).
  // Excludes 'lost' (not a forward flow stage).
  const allowedStages = useMemo(() => {
    const currentIdx = ACTIVE_STAGES.indexOf(stage)
    if (currentIdx < 0) return [stage]
    return ACTIVE_STAGES.slice(0, currentIdx + 1).filter(s => s !== 'lost')
  }, [stage])

  const [selectedStage, setSelectedStage] = useState<DealStage>(stage)
  const availableTypes = STAGE_DOCUMENT_TYPES[selectedStage] ?? []
  const [docType, setDocType] = useState(availableTypes[0] ?? '')

  const [contractDuration, setContractDuration] = useState('')
  const [contractStartDate, setContractStartDate] = useState('')
  const [paymentFrequency, setPaymentFrequency]   = useState('')
  const [contractValue, setContractValue]         = useState('')

  // Quotation-specific fields
  const [quotationDate, setQuotationDate]         = useState('')
  const [quotationCurrency, setQuotationCurrency] = useState<'COP' | 'USD'>('COP')
  const [quotationAmount, setQuotationAmount]     = useState('')
  const [quotationNotes, setQuotationNotes]       = useState('')
  const [quotationSeats, setQuotationSeats]       = useState('')

  const isContract  = docType === 'contract'
  const isQuotation = docType === 'quotation'

  // When stage changes, reset docType to first option for that stage
  function changeStage(s: DealStage) {
    setSelectedStage(s)
    const types = STAGE_DOCUMENT_TYPES[s] ?? []
    setDocType(types[0] ?? '')
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragging(false)
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file)    { setError('Selecciona un archivo'); return }
    if (!docType) { setError('Selecciona el tipo de documento'); return }

    const contractData = isContract ? {
      contract_duration:   contractDuration || undefined,
      contract_start_date: contractStartDate || undefined,
      payment_frequency:   paymentFrequency || undefined,
      contract_value_cop:  contractValue ? Number(contractValue.replace(/\D/g, '')) : undefined,
    } : null

    const quotationData = isQuotation ? {
      quotation_date:     quotationDate || undefined,
      quotation_currency: quotationCurrency,
      quotation_amount:   quotationAmount ? Number(quotationAmount.replace(/\D/g, '')) : undefined,
      quotation_notes:    quotationNotes || undefined,
      quotation_seats:    quotationSeats ? Number(quotationSeats) : undefined,
    } : null

    startTransition(async () => {
      try {
        const fd = new FormData()
        fd.append('file', file)
        fd.append('dealId', dealId)
        fd.append('docType', docType)
        fd.append('stage', selectedStage)
        if (contractData) fd.append('contractData', JSON.stringify(contractData))
        if (quotationData) fd.append('quotationData', JSON.stringify(quotationData))

        const res = await fetch('/api/upload-deal-document', { method: 'POST', body: fd })
        const json = await res.json()
        if (!res.ok) {
          setError(json.error ?? 'Error al subir')
          return
        }
        setError(null)
        setFile(null)
        setQuotationDate('')
        setQuotationAmount('')
        setQuotationNotes('')
        setQuotationSeats('')
        setQuotationCurrency('COP')
        setContractDuration('')
        setContractStartDate('')
        setPaymentFrequency('')
        setContractValue('')
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al subir')
      }
    })
  }

  const inputClass = 'w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 bg-white text-gray-900 placeholder:text-gray-500'
  const labelClass = 'block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <p className="text-[10px] text-red-500">{error}</p>}

      {/* Stage selector — only stages the deal has passed through */}
      <div>
        <label className={labelClass}>Subir al estado</label>
        <select value={selectedStage} onChange={e => changeStage(e.target.value as DealStage)}
          className={inputClass}>
          {allowedStages.map(s => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}{s === stage ? ' (actual)' : ''}
            </option>
          ))}
        </select>
        {selectedStage !== stage && (
          <p className="text-[10px] text-gray-500 mt-1">
            💡 El documento se asociará al estado pasado <strong>{STAGE_LABELS[selectedStage]}</strong>,
            no al actual.
          </p>
        )}
      </div>

      {availableTypes.length > 0 && (
        <div>
          <label className={labelClass}>Tipo de documento</label>
          <select value={docType} onChange={e => setDocType(e.target.value)} className={inputClass}>
            {availableTypes.map(t => <option key={t} value={t}>{DOC_TYPE_LABELS[t] ?? t}</option>)}
          </select>
        </div>
      )}

      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center cursor-pointer transition-colors
          ${dragging ? 'border-violet-400 bg-violet-50' : file ? 'border-green-300 bg-green-50/40' : 'border-gray-200 hover:border-violet-300'}`}
      >
        <input ref={inputRef} type="file" className="hidden"
          onChange={e => e.target.files?.[0] && setFile(e.target.files[0])} />
        {file ? (
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-green-500" />
            <span className="text-xs text-gray-700">{file.name}</span>
            <button type="button" onClick={e => { e.stopPropagation(); setFile(null) }}>
              <X className="w-3 h-3 text-gray-400" />
            </button>
          </div>
        ) : (
          <><Upload className="w-5 h-5 text-gray-300 mb-1" />
            <span className="text-[10px] text-gray-400">Arrastra o haz clic para subir</span></>
        )}
      </div>

      {isQuotation && (
        <div className="space-y-3 p-3 bg-violet-50/40 rounded-xl border border-violet-100">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Datos de la cotización</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Fecha de cotización *</label>
              <input type="date" value={quotationDate} onChange={e => setQuotationDate(e.target.value)}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Moneda</label>
              <div className="flex gap-1">
                {(['COP', 'USD'] as const).map(c => (
                  <button key={c} type="button" onClick={() => setQuotationCurrency(c)}
                    className={`flex-1 px-2 py-1.5 text-xs rounded-lg border transition-colors ${
                      quotationCurrency === c
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                    }`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className={labelClass}>Monto ({quotationCurrency}) *</label>
            <input
              value={quotationAmount ? Number(quotationAmount.replace(/\D/g, '')).toLocaleString('es-CO') : ''}
              onChange={e => setQuotationAmount(e.target.value.replace(/\D/g, ''))}
              className={inputClass}
              placeholder={quotationCurrency === 'COP' ? 'Ej. 18.500.000' : 'Ej. 4.500'} />
          </div>
          <div>
            <label className={labelClass}>Usuarios cotizados</label>
            <input type="number" min="1" value={quotationSeats}
              onChange={e => setQuotationSeats(e.target.value)}
              className={inputClass} placeholder="Ej. 150" />
            <p className="text-[10px] text-gray-400 mt-0.5">Solo para cotizaciones de suscripción SaaS</p>
          </div>
          <div>
            <label className={labelClass}>Notas (opcional)</label>
            <textarea value={quotationNotes} onChange={e => setQuotationNotes(e.target.value)} rows={2}
              className={`${inputClass} resize-none`} placeholder="Cambios vs. versión anterior..." />
          </div>
        </div>
      )}

      {isContract && (
        <div className="space-y-3 p-3 bg-gray-50/80 rounded-xl border border-gray-200">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Datos del contrato</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Duración</label>
              <select value={contractDuration} onChange={e => setContractDuration(e.target.value)} className={inputClass}>
                <option value="">Sin especificar</option>
                {CONTRACT_DURATIONS.map(d => <option key={d} value={d}>{DURATION_LABELS[d]}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Frecuencia de pago</label>
              <select value={paymentFrequency} onChange={e => setPaymentFrequency(e.target.value)} className={inputClass}>
                <option value="">Sin especificar</option>
                {PAYMENT_FREQUENCIES.map(f => <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Fecha inicio</label>
              <input type="date" value={contractStartDate} onChange={e => setContractStartDate(e.target.value)}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Valor contrato COP</label>
              <input
                value={contractValue ? Number(contractValue.replace(/\D/g, '')).toLocaleString('es-CO') : ''}
                onChange={e => setContractValue(e.target.value.replace(/\D/g, ''))}
                className={inputClass} placeholder="0" />
            </div>
          </div>
        </div>
      )}

      <button type="submit" disabled={isPending}
        className="w-full py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
        {isPending ? 'Subiendo...' : 'Subir documento'}
      </button>
    </form>
  )
}
