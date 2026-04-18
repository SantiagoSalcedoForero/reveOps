'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search, X, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { formatDateTime } from '@/lib/utils/time'

interface ContactRow {
  id: string
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  job_title: string | null
  is_primary_contact: boolean
  avatar_url: string | null
  created_at: string
  company_id: string | null
  company: { id: string; name: string } | null
  assignee: { id: string; full_name: string; avatar_url: string | null } | null
}

interface Props {
  contacts: ContactRow[]
  total: number
  page: number
  pageSize: number
  currentSearch?: string
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center mb-3">
        <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-500">No hay contactos</p>
      <p className="text-xs text-gray-400 mt-0.5">Crea tu primer contacto o ajusta la búsqueda</p>
    </div>
  )
}

export function ContactsTable({ contacts, total, page, pageSize, currentSearch }: Props) {
  const router    = useRouter()
  const pathname  = usePathname()
  const [search, setSearch]  = useState(currentSearch ?? '')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isFirst = useRef(true)
  const totalPages = Math.ceil(total / pageSize)

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      router.push(params.size ? `${pathname}?${params}` : pathname)
    }, 300)
    return () => clearTimeout(debounceRef.current)
  }, [search]) // eslint-disable-line

  function goPage(p: number) {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    params.set('page', String(p))
    router.push(`${pathname}?${params}`)
  }

  function fullName(c: ContactRow) {
    return [c.first_name, c.last_name].filter(Boolean).join(' ')
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre o email..."
            className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 text-gray-900 placeholder:text-gray-400"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <span className="text-xs text-gray-400 ml-auto">{total} {total === 1 ? 'contacto' : 'contactos'}</span>
        <Link
          href="/contacts/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo contacto
        </Link>
      </div>

      {contacts.length === 0 ? <EmptyState /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {['Nombre', 'Cargo', 'Empresa', 'Email', 'Teléfono', 'Asignado', 'Fecha'].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {contacts.map(c => (
                <tr
                  key={c.id}
                  onClick={() => router.push(`/contacts/${c.id}`)}
                  className="hover:bg-gray-50/70 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={fullName(c)} imageUrl={c.avatar_url} size="sm" />
                      <div>
                        <p className="font-medium text-gray-800">{fullName(c)}</p>
                        {c.is_primary_contact && (
                          <span className="text-[9px] font-medium text-violet-500">Contacto principal</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{c.job_title ?? '—'}</td>
                  <td className="px-4 py-3">
                    {c.company ? (
                      <Link
                        href={`/companies/${c.company.id}`}
                        onClick={e => e.stopPropagation()}
                        className="text-violet-600 hover:text-violet-700 hover:underline"
                      >
                        {c.company.name}
                      </Link>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{c.email ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.phone ?? '—'}</td>
                  <td className="px-4 py-3">
                    {c.assignee
                      ? <div className="flex items-center gap-2">
                          <Avatar name={c.assignee.full_name} imageUrl={c.assignee.avatar_url} size="sm" />
                          <span className="text-xs text-gray-700">{c.assignee.full_name}</span>
                        </div>
                      : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDateTime(c.created_at)}</td>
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
