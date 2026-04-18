'use client'

import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'

/**
 * Card colapsable con estado persistido por clave (localStorage).
 * Default: expandido la primera vez.
 */
export function CollapsibleCard({
  storageKey, header, children, className = '', maxHeight,
}: {
  storageKey: string
  header: React.ReactNode
  children: React.ReactNode
  className?: string
  /** Alto máximo del contenido cuando está expandido. Ej: '400px' */
  maxHeight?: string
}) {
  // Hidratación segura: arrancar siempre expandido, leer storage tras mount.
  const [open, setOpen] = useState(true)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const v = localStorage.getItem(storageKey)
      if (v === '0') setOpen(false)
    } catch {}
    setHydrated(true)
  }, [storageKey])

  function toggle() {
    setOpen(o => {
      const next = !o
      try { localStorage.setItem(storageKey, next ? '1' : '0') } catch {}
      return next
    })
  }

  return (
    <div className={`bg-white rounded-xl border border-gray-200 ${className}`}>
      <div
        role="button" tabIndex={0}
        onClick={toggle}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}
        className="w-full flex items-center justify-between px-5 py-3 text-left hover:bg-gray-50/60 rounded-t-xl transition-colors cursor-pointer select-none">
        <div className="flex-1 min-w-0">{header}</div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform shrink-0 ${open ? '' : '-rotate-90'}`} />
      </div>
      {hydrated && open && (
        <div
          className={`px-5 pb-4 ${maxHeight ? 'overflow-y-auto' : ''}`}
          style={maxHeight ? { maxHeight } : undefined}
        >
          {children}
        </div>
      )}
    </div>
  )
}
