'use client'

import { useEffect, useRef, useState } from 'react'
import { X, Search } from 'lucide-react'

interface LostReason {
  id: string
  reason: string
  stage: string
}

interface Competitor {
  id: string
  name: string
}

interface LostData {
  reasonId: string
  notes: string
  competitorId: string | null
  competitorPrice: number | null
  lostAt: string
}

interface Props {
  fromStage: string
  reasons: LostReason[]
  competitors: Competitor[]
  onConfirm: (data: LostData) => void
  onCancel: () => void
}

const inputCls = 'w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400'

export function LostReasonModal({ fromStage, reasons, competitors, onConfirm, onCancel }: Props) {
  const stageReasons = reasons.filter(r => !r.stage || r.stage === fromStage)
  const [selectedId, setSelectedId] = useState<string>('')
  const [notes, setNotes]           = useState('')
  const [lostToCompetitor, setLostToCompetitor] = useState(false)
  const [competitorId, setCompetitorId] = useState('')
  const [competitorSearch, setCompetitorSearch] = useState('')
  const [competitorPrice, setCompetitorPrice] = useState('')
  const [lostAt, setLostAt] = useState(new Date().toISOString().slice(0, 10))
  const overlayRef = useRef<HTMLDivElement>(null)

  const filteredCompetitors = competitorSearch.trim()
    ? competitors.filter(c => c.name.toLowerCase().includes(competitorSearch.toLowerCase()))
    : competitors

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onCancel()
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onCancel() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  function handleConfirm() {
    onConfirm({
      reasonId: selectedId === '__none__' ? '' : selectedId,
      notes,
      competitorId: lostToCompetitor && competitorId ? competitorId : null,
      competitorPrice: lostToCompetitor && competitorPrice ? Number(competitorPrice.replace(/\D/g, '')) : null,
      lostAt: new Date(lostAt + 'T12:00:00').toISOString(),
    })
  }

  const selectedCompetitor = competitors.find(c => c.id === competitorId)

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-900">Razón de pérdida</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-gray-500 mb-3">¿Por qué se pierde este trato?</p>

        <div className="space-y-1.5 mb-4 max-h-40 overflow-y-auto">
          {stageReasons.length === 0 ? (
            <p className="text-xs text-gray-400 italic">Sin razones configuradas para esta etapa</p>
          ) : stageReasons.map(r => (
            <label key={r.id} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer border transition-colors
              ${selectedId === r.id ? 'border-violet-400 bg-violet-50' : 'border-gray-100 hover:bg-gray-50'}`}>
              <input type="radio" name="lost_reason" value={r.id}
                checked={selectedId === r.id} onChange={() => setSelectedId(r.id)}
                className="accent-violet-600" />
              <span className="text-xs text-gray-700">{r.reason}</span>
            </label>
          ))}
          <label className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer border transition-colors
            ${selectedId === '__none__' ? 'border-violet-400 bg-violet-50' : 'border-gray-100 hover:bg-gray-50'}`}>
            <input type="radio" name="lost_reason" value="__none__"
              checked={selectedId === '__none__'} onChange={() => setSelectedId('__none__')}
              className="accent-violet-600" />
            <span className="text-xs text-gray-400 italic">Sin razón específica</span>
          </label>
        </div>

        {/* Lost to competitor */}
        <div className="mb-4">
          <label className="flex items-center gap-2.5 cursor-pointer mb-3">
            <input type="checkbox" checked={lostToCompetitor}
              onChange={e => { setLostToCompetitor(e.target.checked); if (!e.target.checked) { setCompetitorId(''); setCompetitorPrice('') } }}
              className="w-3.5 h-3.5 accent-violet-600" />
            <span className="text-xs font-medium text-gray-700">Perdido ante la competencia</span>
          </label>

          {lostToCompetitor && (
            <div className="space-y-3 pl-6 border-l-2 border-violet-100">
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Competidor</label>
                {selectedCompetitor ? (
                  <div className={`${inputCls} flex items-center justify-between`}>
                    <span>{selectedCompetitor.name}</span>
                    <button type="button" onClick={() => setCompetitorId('')} className="text-gray-400 hover:text-gray-600">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                    <input value={competitorSearch}
                      onChange={e => setCompetitorSearch(e.target.value)}
                      className={`${inputCls} pl-7`}
                      placeholder="Buscar competidor..." />
                    {competitorSearch && filteredCompetitors.length > 0 && (
                      <div className="absolute z-10 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-32 overflow-y-auto">
                        {filteredCompetitors.map(c => (
                          <button key={c.id} type="button"
                            onClick={() => { setCompetitorId(c.id); setCompetitorSearch('') }}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50">
                            {c.name}
                          </button>
                        ))}
                      </div>
                    )}
                    {competitors.length === 0 && (
                      <p className="text-[10px] text-gray-400 mt-1">No hay competidores. Agrégalos en Competencia.</p>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Precio del competidor (COP)</label>
                <input value={competitorPrice ? Number(competitorPrice).toLocaleString('es-CO') : ''}
                  onChange={e => setCompetitorPrice(e.target.value.replace(/\D/g, ''))}
                  className={inputCls} placeholder="Opcional" />
              </div>
            </div>
          )}
        </div>

        <div className="mb-3">
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Fecha de pérdida</label>
          <input type="date" value={lostAt} onChange={e => setLostAt(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className={inputCls} />
        </div>

        <textarea
          value={notes} onChange={e => setNotes(e.target.value)}
          placeholder="Notas adicionales (opcional)..."
          rows={2}
          className={`${inputCls} resize-none mb-4`}
        />

        <div className="flex gap-2">
          <button onClick={onCancel}
            className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            Cancelar
          </button>
          <button disabled={!selectedId} onClick={handleConfirm}
            className="flex-1 py-2 text-xs font-medium text-white bg-red-500 hover:bg-red-600 disabled:opacity-40 rounded-lg transition-colors">
            Marcar como perdido
          </button>
        </div>
      </div>
    </div>
  )
}
