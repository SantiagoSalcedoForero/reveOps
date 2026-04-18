'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search, X, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { formatDate } from '@/lib/utils/time'

interface CompanyRow {
  id: string
  name: string
  industry: string | null
  size_range: string | null
  city: string | null
  website: string | null
  nit: string | null
  auto_created: boolean
  created_at: string
  logo_url: string | null
  contacts: { count: number }[]
  deals: { count: number }[]
}

interface Props {
  companies: CompanyRow[]
  total: number
  page: number
  pageSize: number
  currentSearch?: string
  currentIndustry?: string
  industries: string[]
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center mb-3">
        <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-500">No hay empresas</p>
      <p className="text-xs text-gray-400 mt-0.5">Crea tu primera empresa o ajusta la búsqueda</p>
    </div>
  )
}

export function CompaniesTable({
  companies, total, page, pageSize, currentSearch, currentIndustry, industries,
}: Props) {
  const router   = useRouter()
  const pathname = usePathname()
  const [search, setSearch]     = useState(currentSearch ?? '')
  const [industry, setIndustry] = useState(currentIndustry ?? '')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isFirst = useRef(true)
  const totalPages = Math.ceil(total / pageSize)

  function buildParams(overrides: Record<string, string>) {
    const p = new URLSearchParams()
    if (search)   p.set('search', search)
    if (industry) p.set('industry', industry)
    Object.entries(overrides).forEach(([k, v]) => v ? p.set(k, v) : p.delete(k))
    return p
  }

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      const p = new URLSearchParams()
      if (search)   p.set('search', search)
      if (industry) p.set('industry', industry)
      router.push(p.size ? `${pathname}?${p}` : pathname)
    }, 300)
    return () => clearTimeout(debounceRef.current)
  }, [search, industry]) // eslint-disable-line

  function goPage(p: number) {
    const params = buildParams({ page: String(p) })
    router.push(`${pathname}?${params}`)
  }

  function contactCount(c: CompanyRow) { return c.contacts?.[0]?.count ?? 0 }
  function dealCount(c: CompanyRow)    { return c.deals?.[0]?.count    ?? 0 }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 flex-wrap">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar empresa..."
            className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900 placeholder:text-gray-400"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {industries.length > 0 && (
          <select
            value={industry}
            onChange={e => setIndustry(e.target.value)}
            className="py-1.5 pl-2 pr-6 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-600 bg-white"
          >
            <option value="">Todas las industrias</option>
            {industries.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        )}

        <span className="text-xs text-gray-400 ml-auto">{total} {total === 1 ? 'empresa' : 'empresas'}</span>
        <Link
          href="/companies/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Nueva empresa
        </Link>
      </div>

      {companies.length === 0 ? <EmptyState /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {['Empresa', 'Industria', 'Ciudad', 'NIT', 'Contactos', 'Tratos', 'Creada'].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {companies.map(c => (
                <tr
                  key={c.id}
                  onClick={() => router.push(`/companies/${c.id}`)}
                  className="hover:bg-gray-50/70 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={c.name} imageUrl={c.logo_url} size="sm" square />
                      <div>
                        <p className="font-medium text-gray-800">{c.name}</p>
                        {c.auto_created && (
                          <span className="text-[9px] text-gray-400">Auto-creada</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{c.industry ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.city ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.nit ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{contactCount(c)}</td>
                  <td className="px-4 py-3 text-gray-500">{dealCount(c)}</td>
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1 px-4 py-3 border-t border-gray-100">
          <button onClick={() => goPage(page - 1)} disabled={page <= 1}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            const p = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i
            return (
              <button key={p} onClick={() => goPage(p)}
                className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${p === page ? 'bg-violet-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
                {p}
              </button>
            )
          })}
          <button onClick={() => goPage(page + 1)} disabled={page >= totalPages}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
