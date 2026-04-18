'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateStageProbability, addLostReason, toggleLostReason } from '@/lib/admin/actions'
import { Plus, Eye, EyeOff } from 'lucide-react'

const STAGE_LABELS: Record<string, string> = {
  quotation: 'Cotización',
  client_analysis: 'Análisis cliente',
  poc: 'POC',
  selected: 'Elegido',
  vendor_creation: 'Creación proveedor',
  signing: 'Firma',
  paid: 'Ganado',
}

const ACTIVE_STAGES = ['quotation', 'client_analysis', 'poc', 'selected', 'vendor_creation', 'signing']

interface StageProb {
  stage: string
  probability: number
}

interface LostReason {
  id: string
  stage: string
  reason: string
  is_active: boolean
  sort_order: number
}

function ProbabilityRow({ row }: { row: StageProb }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(String(row.probability))
  const [saved, setSaved] = useState(false)

  function handleBlur() {
    const num = Math.min(100, Math.max(0, Number(value) || 0))
    setValue(String(num))
    if (num === row.probability) return
    startTransition(async () => {
      await updateStageProbability(row.stage, num)
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
      router.refresh()
    })
  }

  return (
    <tr className="border-b border-gray-50 last:border-0">
      <td className="py-2.5 pr-4 text-xs font-medium text-gray-700">{STAGE_LABELS[row.stage] ?? row.stage}</td>
      <td className="py-2.5">
        <div className="flex items-center gap-2">
          <input
            type="number" min="0" max="100"
            value={value}
            onChange={e => setValue(e.target.value)}
            onBlur={handleBlur}
            className="w-20 text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-right text-gray-900 placeholder:text-gray-500"
          />
          <span className="text-xs text-gray-400">%</span>
          {isPending && <span className="text-[10px] text-gray-400">...</span>}
          {saved && <span className="text-[10px] text-violet-500">✓</span>}
        </div>
      </td>
      <td className="py-2.5 pl-4">
        <div className="h-1.5 bg-gray-100 rounded-full w-24 overflow-hidden">
          <div className="h-full bg-violet-500 rounded-full transition-all"
            style={{ width: `${Math.min(100, Number(value) || 0)}%` }} />
        </div>
      </td>
    </tr>
  )
}

function LostReasonSection({ stage, reasons }: { stage: string; reasons: LostReason[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [newReason, setNewReason] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!newReason.trim()) return
    startTransition(async () => {
      try {
        await addLostReason(stage, newReason.trim())
        setNewReason('')
        setAdding(false)
        setError(null)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  function handleToggle(id: string, current: boolean) {
    startTransition(async () => {
      await toggleLostReason(id, !current)
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
          {STAGE_LABELS[stage] ?? stage}
        </p>
        <button onClick={() => setAdding(v => !v)}
          className="flex items-center gap-1 text-[10px] text-violet-600 hover:text-violet-700">
          <Plus className="w-3 h-3" />Agregar
        </button>
      </div>

      <ul className="space-y-1 mb-2">
        {reasons.map(r => (
          <li key={r.id} className="flex items-center gap-2">
            <span className={`flex-1 text-xs truncate ${r.is_active ? 'text-gray-700' : 'text-gray-300 line-through'}`}>
              {r.reason}
            </span>
            <button onClick={() => handleToggle(r.id, r.is_active)} disabled={isPending}
              className="text-gray-300 hover:text-gray-500 shrink-0">
              {r.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </li>
        ))}
        {reasons.length === 0 && (
          <li className="text-[10px] text-gray-300">Sin razones configuradas</li>
        )}
      </ul>

      {adding && (
        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            autoFocus
            value={newReason}
            onChange={e => setNewReason(e.target.value)}
            placeholder="Nueva razón..."
            className="flex-1 text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500"
          />
          <button type="submit" disabled={isPending}
            className="px-2.5 py-1.5 text-xs text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
            {isPending ? '...' : 'OK'}
          </button>
        </form>
      )}
      {error && <p className="text-[10px] text-red-500 mt-1">{error}</p>}
    </div>
  )
}

export function PipelineConfig({ stageProbs, lostReasons }: {
  stageProbs: StageProb[]
  lostReasons: LostReason[]
}) {
  const probMap = Object.fromEntries(stageProbs.map(p => [p.stage, p]))
  const reasonsByStage = ACTIVE_STAGES.reduce<Record<string, LostReason[]>>((acc, s) => {
    acc[s] = lostReasons.filter(r => r.stage === s)
    return acc
  }, {})

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="mb-4">
        <p className="text-sm font-semibold text-gray-900">Pipeline</p>
        <p className="text-xs text-gray-400 mt-0.5">Probabilidades de cierre y razones de pérdida</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stage probabilities */}
        <div>
          <p className="text-xs font-semibold text-gray-700 mb-3">Probabilidades por etapa</p>
          <table className="w-full">
            <tbody>
              {ACTIVE_STAGES.concat(['paid']).map(stage => (
                <ProbabilityRow
                  key={stage}
                  row={probMap[stage] ?? { stage, probability: 0 }}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Lost reasons */}
        <div>
          <p className="text-xs font-semibold text-gray-700 mb-3">Razones de pérdida</p>
          <div className="space-y-4">
            {ACTIVE_STAGES.map(stage => (
              <LostReasonSection
                key={stage}
                stage={stage}
                reasons={reasonsByStage[stage] ?? []}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
