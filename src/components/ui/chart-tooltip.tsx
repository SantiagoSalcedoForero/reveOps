'use client'

import { useRef, useState, useCallback } from 'react'

export interface TipState {
  x: number
  y: number
  lines: (string | null)[]
  visible: boolean
}

export function useChartTooltip() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<TipState>({ x: 0, y: 0, lines: [], visible: false })

  const show = useCallback((e: React.MouseEvent, lines: (string | null)[]) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setTip({ x: e.clientX - rect.left, y: e.clientY - rect.top, lines, visible: true })
  }, [])

  const move = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setTip(prev => ({ ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top }))
  }, [])

  const hide = useCallback(() => setTip(prev => ({ ...prev, visible: false })), [])

  return { containerRef, tip, show, move, hide }
}

export function ChartTooltip({ tip }: { tip: TipState }) {
  if (!tip.visible) return null
  const filtered = tip.lines.filter(Boolean) as string[]
  return (
    <div
      className="absolute z-30 pointer-events-none bg-gray-900/95 text-white text-[10px] rounded-lg px-2.5 py-1.5 shadow-xl min-w-max"
      style={{ left: tip.x + 12, top: Math.max(4, tip.y - 20) }}
    >
      {filtered.map((l, i) => (
        <p key={i} className={i === 0 ? 'font-semibold' : 'text-gray-300 mt-0.5'}>{l}</p>
      ))}
    </div>
  )
}
