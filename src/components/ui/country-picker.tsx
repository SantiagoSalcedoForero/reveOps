'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { Search, Check } from 'lucide-react'

// Países hispanohablantes (ordenados alfabéticamente)
export const HISPANIC_COUNTRIES = [
  'Argentina',
  'Bolivia',
  'Chile',
  'Colombia',
  'Costa Rica',
  'Cuba',
  'Ecuador',
  'El Salvador',
  'España',
  'Guatemala',
  'Guinea Ecuatorial',
  'Honduras',
  'México',
  'Nicaragua',
  'Panamá',
  'Paraguay',
  'Perú',
  'Puerto Rico',
  'República Dominicana',
  'Uruguay',
  'Venezuela',
] as const

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function CountryPicker({
  value, onChange, placeholder = 'Selecciona un país',
  className = '',
}: {
  value: string | null
  onChange: (v: string | null) => void
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function click(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false); setQuery('')
      }
    }
    if (open) document.addEventListener('mousedown', click)
    return () => document.removeEventListener('mousedown', click)
  }, [open])

  const filtered = useMemo(() => {
    if (!query.trim()) return HISPANIC_COUNTRIES
    const q = normalize(query)
    return HISPANIC_COUNTRIES.filter(c => normalize(c).includes(q))
  }, [query])

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen(o => !o)}
        className="w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 bg-white text-left flex items-center justify-between">
        <span className={value ? 'text-gray-900' : 'text-gray-400'}>
          {value ?? placeholder}
        </span>
        <svg className="w-3 h-3 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          <div className="relative p-2 border-b border-gray-100">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-300" />
            <input autoFocus
              value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Buscar país..."
              className="w-full pl-7 pr-2 py-1 text-xs border border-gray-200 rounded-md outline-none focus:border-violet-400 text-gray-900" />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-1.5 text-[11px] text-gray-400">Sin resultados</li>
            ) : filtered.map(c => (
              <li key={c}>
                <button type="button" onClick={() => { onChange(c); setOpen(false); setQuery('') }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-violet-50
                    ${value === c ? 'text-violet-700 bg-violet-50 font-medium' : 'text-gray-700'}`}>
                  <span>{c}</span>
                  {value === c && <Check className="w-3 h-3" />}
                </button>
              </li>
            ))}
          </ul>
          {value && (
            <button type="button" onClick={() => { onChange(null); setOpen(false); setQuery('') }}
              className="w-full border-t border-gray-100 px-3 py-1.5 text-[10px] text-gray-400 hover:text-red-500">
              Quitar selección
            </button>
          )}
        </div>
      )}
    </div>
  )
}
