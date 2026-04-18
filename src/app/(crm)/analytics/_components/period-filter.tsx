'use client'

import { useMemo, useState } from 'react'
import { Calendar } from 'lucide-react'

export type PeriodPreset = 'last7d' | 'last30d' | 'this_week' | 'this_month' | 'this_quarter' | 'this_year' | 'fulltime' | 'custom'

export interface Period { start: string; end: string; label: string }

const PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: 'fulltime',     label: 'Todo el tiempo' },
  { key: 'last7d',       label: 'Últimos 7 días' },
  { key: 'last30d',      label: 'Últimos 30 días' },
  { key: 'this_week',    label: 'Semana actual' },
  { key: 'this_month',   label: 'Mes actual' },
  { key: 'this_quarter', label: 'Trimestre actual' },
  { key: 'this_year',    label: 'Año actual' },
  { key: 'custom',       label: 'Personalizado' },
]

function computePeriod(preset: PeriodPreset, customStart?: string, customEnd?: string): Period {
  const now = new Date()
  const fmt = (d: Date) => d.toISOString().slice(0, 10)

  switch (preset) {
    case 'last7d': {
      const s = new Date(now); s.setDate(s.getDate() - 6)
      return { start: fmt(s), end: fmt(now), label: 'Últimos 7 días' }
    }
    case 'last30d': {
      const s = new Date(now); s.setDate(s.getDate() - 29)
      return { start: fmt(s), end: fmt(now), label: 'Últimos 30 días' }
    }
    case 'this_week': {
      const day = now.getDay()
      const s = new Date(now); s.setDate(s.getDate() - (day === 0 ? 6 : day - 1))
      return { start: fmt(s), end: fmt(now), label: 'Semana actual' }
    }
    case 'this_month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1)
      return { start: fmt(s), end: fmt(now), label: 'Mes actual' }
    }
    case 'this_quarter': {
      const qMonth = Math.floor(now.getMonth() / 3) * 3
      const s = new Date(now.getFullYear(), qMonth, 1)
      return { start: fmt(s), end: fmt(now), label: 'Trimestre actual' }
    }
    case 'this_year': {
      const s = new Date(now.getFullYear(), 0, 1)
      return { start: fmt(s), end: fmt(now), label: 'Año actual' }
    }
    case 'fulltime':
      return { start: '2020-01-01', end: fmt(now), label: 'Todo el tiempo' }
    case 'custom':
      return {
        start: customStart || fmt(new Date(now.getFullYear(), 0, 1)),
        end: customEnd || fmt(now),
        label: 'Personalizado',
      }
  }
}

export function usePeriod(defaultPreset: PeriodPreset = 'this_year') {
  const [preset, setPreset] = useState<PeriodPreset>(defaultPreset)
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const period = useMemo(() => computePeriod(preset, customStart, customEnd), [preset, customStart, customEnd])
  return { preset, setPreset, customStart, setCustomStart, customEnd, setCustomEnd, period }
}

export function PeriodFilter({
  preset, onPreset, customStart, customEnd, onCustomStart, onCustomEnd,
}: {
  preset: PeriodPreset
  onPreset: (p: PeriodPreset) => void
  customStart?: string
  customEnd?: string
  onCustomStart?: (v: string) => void
  onCustomEnd?: (v: string) => void
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Calendar className="w-3 h-3 text-gray-400" />
      <div className="flex gap-1 flex-wrap">
        {PRESETS.map(p => (
          <button key={p.key} onClick={() => onPreset(p.key)}
            className={`px-2 py-0.5 text-[10px] font-medium rounded-full border transition-colors ${
              preset === p.key
                ? 'bg-violet-600 text-white border-violet-600'
                : 'bg-white text-gray-500 border-gray-200 hover:border-violet-300'
            }`}>
            {p.label}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-1 text-[10px]">
          <input type="date" value={customStart} onChange={e => onCustomStart?.(e.target.value)}
            className="px-1.5 py-0.5 border border-gray-200 rounded text-[10px] text-gray-700 outline-none focus:border-violet-400" />
          <span className="text-gray-400">→</span>
          <input type="date" value={customEnd} onChange={e => onCustomEnd?.(e.target.value)}
            className="px-1.5 py-0.5 border border-gray-200 rounded text-[10px] text-gray-700 outline-none focus:border-violet-400" />
        </div>
      )}
    </div>
  )
}
