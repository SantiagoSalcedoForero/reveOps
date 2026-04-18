'use client'

import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'

interface Props {
  total: number
  currentStatus?: string
  currentSource?: string
  currentSearch?: string
}

export function LeadsFilters({ total, currentStatus, currentSource, currentSearch }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [search, setSearch] = useState(currentSearch ?? '')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isFirstRender = useRef(true)

  function buildUrl(overrides: {
    status?: string | null
    source?: string | null
    search?: string | null
  }) {
    const params = new URLSearchParams()
    const status  = overrides.status  !== undefined ? overrides.status  : (currentStatus ?? '')
    const source  = overrides.source  !== undefined ? overrides.source  : (currentSource ?? '')
    const srch    = overrides.search  !== undefined ? overrides.search  : search
    if (status) params.set('status', status)
    if (source) params.set('source', source)
    if (srch)   params.set('search', srch)
    const qs = params.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }

  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      router.push(buildUrl({ search: search || null }))
    }, 300)
    return () => clearTimeout(debounceRef.current)
  }, [search]) // eslint-disable-line

  const hasFilters = currentStatus || currentSource || (currentSearch && currentSearch.length > 0)

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 mb-3 flex flex-wrap items-center gap-2">

      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, email o empresa..."
          className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900 placeholder:text-gray-400"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Status */}
      <select
        value={currentStatus ?? ''}
        onChange={(e) => router.push(buildUrl({ status: e.target.value || null }))}
        className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-violet-400 text-gray-600 bg-white"
      >
        <option value="">Todos los estados</option>
        <option value="visitor">Visitante</option>
        <option value="lead">Lead</option>
        <option value="qualified">Calificado</option>
        <option value="lost">Perdido</option>
      </select>

      {/* Source */}
      <select
        value={currentSource ?? ''}
        onChange={(e) => router.push(buildUrl({ source: e.target.value || null }))}
        className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-violet-400 text-gray-600 bg-white"
      >
        <option value="">Todos los canales</option>
        <option value="seo">SEO</option>
        <option value="google_ads">Google Ads</option>
        <option value="referral">Referido</option>
        <option value="whatsapp_bot">WhatsApp Bot</option>
        <option value="direct">Directo</option>
        <option value="social">Social</option>
      </select>

      {/* Count */}
      <span className="text-xs text-gray-400 ml-auto whitespace-nowrap">
        {total} {total === 1 ? 'lead' : 'leads'}
      </span>

      {/* Clear */}
      {hasFilters && (
        <button
          onClick={() => { setSearch(''); router.push(pathname) }}
          className="text-xs text-violet-600 hover:text-violet-700 font-medium whitespace-nowrap"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  )
}
