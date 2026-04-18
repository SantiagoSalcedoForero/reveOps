'use client'

import { useRouter, useSearchParams } from 'next/navigation'

export function YearPicker({ value, years }: { value: number; years: number[] }) {
  const router = useRouter()
  const sp = useSearchParams()

  function onChange(y: string) {
    const params = new URLSearchParams(sp)
    params.set('year', y)
    router.push(`?${params.toString()}`)
  }

  return (
    <div className="flex items-center gap-2">
      <label className="text-[11px] text-gray-500 font-medium">Año:</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="text-xs px-3 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none focus:border-violet-400">
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  )
}
