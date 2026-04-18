'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { uploadQuotation } from '@/lib/pipeline/actions'
import { Upload, X, FileText, ChevronDown, ChevronUp } from 'lucide-react'

interface Props { dealId: string }

export function QuotationUploader({ dealId }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [file, setFile]   = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [amount, setAmount]     = useState('')
  const [quotationDate, setQuotationDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes]       = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragging(false)
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file)  { setError('Selecciona un archivo'); return }
    const amountNum = Number(amount.replace(/\D/g, ''))
    if (!amountNum) { setError('El monto es requerido'); return }

    startTransition(async () => {
      try {
        const buf    = await file.arrayBuffer()
        const base64 = btoa(String.fromCharCode(...new Uint8Array(buf)))
        await uploadQuotation(dealId, base64, file.name, file.type, amountNum, notes || null, quotationDate || null)
        setError(null); setFile(null); setAmount(''); setQuotationDate(new Date().toISOString().slice(0, 10)); setNotes(''); setOpen(false)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al subir')
      }
    })
  }

  const inputClass = 'w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400'

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
        Subir nueva versión
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {open && (
        <form onSubmit={handleSubmit} className="px-4 pb-4 space-y-3 border-t border-gray-100">
          {error && <p className="text-[10px] text-red-500 pt-2">{error}</p>}

          {/* Drop zone */}
          <div className="pt-3">
            <div
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center cursor-pointer transition-colors
                ${dragging ? 'border-violet-400 bg-violet-50' : file ? 'border-green-300 bg-green-50/40' : 'border-gray-200 hover:border-violet-300'}`}
            >
              <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx"
                className="hidden" onChange={e => e.target.files?.[0] && setFile(e.target.files[0])} />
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
                  <span className="text-[10px] text-gray-400">Arrastra o haz clic</span></>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Monto COP *</label>
              <input value={amount ? Number(amount).toLocaleString('es-CO') : ''}
                onChange={e => setAmount(e.target.value.replace(/\D/g, ''))}
                className={inputClass} placeholder="Ej. 18.500.000" />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Fecha *</label>
              <input type="date" value={quotationDate} onChange={e => setQuotationDate(e.target.value)}
                className={inputClass} />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Notas</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              className={`${inputClass} resize-none`} />
          </div>

          <button type="submit" disabled={isPending}
            className="w-full py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
            {isPending ? 'Subiendo...' : 'Subir cotización'}
          </button>
        </form>
      )}
    </div>
  )
}
