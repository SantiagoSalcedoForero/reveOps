'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveRevenueTarget } from '@/lib/admin/actions'

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

interface TargetRow {
  year: number
  month: number
  target_cop: number
}

export function RevenueTargetsForm({ currentYear, existing }: {
  currentYear: number
  existing: TargetRow[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [year, setYear] = useState(currentYear)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const existingMap = Object.fromEntries(
    existing.filter(r => r.year === year).map(r => [r.month, r.target_cop])
  )

  const [values, setValues] = useState<Record<number, string>>(
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        i + 1,
        existingMap[i + 1] != null ? String(existingMap[i + 1]) : '',
      ])
    )
  )

  function handleYearChange(newYear: number) {
    setYear(newYear)
    const newMap = Object.fromEntries(
      existing.filter(r => r.year === newYear).map(r => [r.month, r.target_cop])
    )
    setValues(Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        i + 1,
        newMap[i + 1] != null ? String(newMap[i + 1]) : '',
      ])
    ))
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const entries = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      value: Number((values[i + 1] ?? '').replace(/\D/g, '') || 0),
    })).filter(e => e.value > 0)

    if (!entries.length) return

    startTransition(async () => {
      try {
        await Promise.all(entries.map(e => saveRevenueTarget(year, e.month, e.value)))
        setSaved(true)
        setError(null)
        setTimeout(() => setSaved(false), 2000)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  const total = Array.from({ length: 12 }, (_, i) =>
    Number((values[i + 1] ?? '').replace(/\D/g, '') || 0)
  ).reduce((s, v) => s + v, 0)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">Metas de ingresos</p>
          <p className="text-xs text-gray-400 mt-0.5">Objetivos mensuales en COP</p>
        </div>
        {/* Year selector */}
        <div className="flex items-center gap-1.5">
          <button onClick={() => handleYearChange(year - 1)}
            className="w-7 h-7 rounded-lg border border-gray-200 text-gray-500 hover:border-violet-300 flex items-center justify-center text-sm">
            ‹
          </button>
          <span className="text-sm font-semibold text-gray-700 w-12 text-center">{year}</span>
          <button onClick={() => handleYearChange(year + 1)}
            className="w-7 h-7 rounded-lg border border-gray-200 text-gray-500 hover:border-violet-300 flex items-center justify-center text-sm">
            ›
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {Array.from({ length: 12 }, (_, i) => {
            const month = i + 1
            const isCurrentMonth = year === currentYear && month === new Date().getMonth() + 1
            return (
              <div key={month}>
                <label className={`block text-[10px] font-medium mb-0.5 ${
                  isCurrentMonth ? 'text-violet-600' : 'text-gray-400'
                }`}>
                  {MONTHS[i]}{isCurrentMonth ? ' ●' : ''}
                </label>
                <input
                  value={values[month] ? Number(values[month]).toLocaleString('es-CO') : ''}
                  onChange={e => setValues(v => ({ ...v, [month]: e.target.value.replace(/\D/g, '') }))}
                  className={`w-full text-xs px-2 py-1.5 border rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500 ${
                    isCurrentMonth ? 'border-violet-200 bg-violet-50/30' : 'border-gray-200'
                  }`}
                  placeholder="0"
                />
              </div>
            )
          })}
        </div>

        {/* Total */}
        {total > 0 && (
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <p className="text-xs text-gray-400">Total anual</p>
            <p className="text-sm font-bold text-gray-900">
              {total.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })}
            </p>
          </div>
        )}

        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex items-center gap-2">
          <button type="submit" disabled={isPending}
            className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
            {isPending ? 'Guardando...' : 'Guardar metas'}
          </button>
          {saved && <span className="text-xs text-violet-500">Guardado</span>}
        </div>
      </form>
    </div>
  )
}
