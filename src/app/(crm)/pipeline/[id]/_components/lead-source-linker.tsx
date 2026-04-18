'use client'

import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { linkLeadToDeal } from '@/lib/pipeline/actions'
import { searchEntities } from '@/lib/tasks/queries'
import { Search, X, Link2 } from 'lucide-react'

type LinkedLead = { id: string; first_name: string | null; last_name: string | null; email: string | null; created_at: string | null } | null

export function LeadSourceLinker({ dealId, currentLead }: { dealId: string; currentLead: LinkedLead }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<{ id: string; name: string; email?: string | null }[]>([])
  const [loading, setLoading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    clearTimeout(debounceRef.current)
    if (!open) return
    setLoading(true)
    debounceRef.current = setTimeout(async () => {
      const res = await searchEntities('lead', query)
      setResults(res)
      setLoading(false)
    }, 250)
    return () => clearTimeout(debounceRef.current)
  }, [query, open])

  function link(id: string | null) {
    startTransition(async () => {
      await linkLeadToDeal(dealId, id)
      setOpen(false); setQuery('')
      router.refresh()
    })
  }

  const name = currentLead
    ? [currentLead.first_name, currentLead.last_name].filter(Boolean).join(' ') || currentLead.email || 'Lead'
    : null

  return (
    <div className="relative">
      {currentLead ? (
        <div className="inline-flex items-center gap-1.5 text-[11px] text-violet-600 bg-violet-50 px-2 py-0.5 rounded">
          <Link2 className="w-3 h-3" />
          Lead: <span className="font-medium">{name}</span>
          <button onClick={() => link(null)} disabled={isPending} title="Desvincular"
            className="text-violet-400 hover:text-red-500">
            <X className="w-3 h-3" />
          </button>
        </div>
      ) : (
        <button onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-[11px] text-violet-600 hover:bg-violet-50 px-2 py-0.5 rounded border border-violet-200">
          <Link2 className="w-3 h-3" />
          Vincular lead fuente
        </button>
      )}

      {open && (
        <div className="absolute z-20 left-0 top-full mt-1 w-72 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
          <div className="relative p-2 border-b border-gray-100">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-300" />
            <input autoFocus
              value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Buscar lead..."
              className="w-full pl-7 pr-2 py-1 text-xs border border-gray-200 rounded-md outline-none focus:border-violet-400 text-gray-900" />
          </div>
          <div className="max-h-60 overflow-y-auto">
            {loading && <p className="px-3 py-2 text-[11px] text-gray-400">Buscando...</p>}
            {!loading && results.length === 0 && (
              <p className="px-3 py-2 text-[11px] text-gray-400">Sin resultados</p>
            )}
            {results.map(r => (
              <button key={r.id} onClick={() => link(r.id)} disabled={isPending}
                className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50">
                <p className="font-medium text-gray-700">{r.name}</p>
                {r.email && <p className="text-[10px] text-gray-400">{r.email}</p>}
              </button>
            ))}
          </div>
          <button onClick={() => setOpen(false)}
            className="w-full border-t border-gray-100 px-3 py-1.5 text-[10px] text-gray-400 hover:text-gray-600">
            Cancelar
          </button>
        </div>
      )}
    </div>
  )
}
