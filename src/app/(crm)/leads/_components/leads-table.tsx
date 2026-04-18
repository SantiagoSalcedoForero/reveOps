'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { LeadRow, LeadStatus, LeadSource } from '@/lib/leads/types'
import {
  STATUS_LABELS, SOURCE_LABELS,
  STATUS_STYLES, SOURCE_STYLES,
} from '@/lib/leads/types'

interface Props {
  leads: LeadRow[]
  total: number
  page: number
  pageSize: number
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  const initials = name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
  if (url) {
    return (
      <div title={name} className="w-[26px] h-[26px] rounded-full overflow-hidden shrink-0">
        <Image src={url} alt={name} width={26} height={26} className="w-full h-full object-cover" />
      </div>
    )
  }
  return (
    <div
      title={name}
      className="w-[26px] h-[26px] rounded-full bg-violet-100 flex items-center justify-center shrink-0"
    >
      <span className="text-[9px] font-bold text-violet-600">{initials}</span>
    </div>
  )
}

function ScoreBar({ score }: { score: number }) {
  const MAX_SCORE = 15
  const pct = Math.min(Math.round((score / MAX_SCORE) * 100), 100)
  const barColor = score >= 12 ? '#22c55e' : score >= 8 ? '#3b82f6' : score >= 5 ? '#f59e0b' : '#f87171'
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-14 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: barColor }} />
      </div>
      <span className="text-[11px] text-gray-500 tabular-nums w-7 text-right">{score}/15</span>
    </div>
  )
}

function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}

function SourceBadge({ source }: { source: LeadSource }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${SOURCE_STYLES[source]}`}>
      {SOURCE_LABELS[source]}
    </span>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center mb-3">
        <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-500">No hay leads</p>
      <p className="text-xs text-gray-400 mt-0.5">Crea tu primer lead o ajusta los filtros</p>
    </div>
  )
}

export function LeadsTable({ leads, total, page, pageSize }: Props) {
  const router = useRouter()
  const totalPages = Math.ceil(total / pageSize)

  function formatDate(d: string) {
    return new Intl.DateTimeFormat('es-CO', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZone: 'America/Bogota',
    }).format(new Date(d))
  }

  function fullName(lead: LeadRow) {
    return [lead.first_name, lead.last_name].filter(Boolean).join(' ') || 'Sin nombre'
  }

  function goToPage(p: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('page', String(p))
    router.push(url.pathname + '?' + url.searchParams.toString())
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Table header bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <span className="text-xs font-medium text-gray-500">
          {total > 0 ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total}` : ''}
        </span>
        <Link
          href="/leads/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo lead
        </Link>
      </div>

      {leads.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {['Nombre', 'Empresa', 'Estado', 'Score', 'Fuente', 'Asignado', 'Fecha', ''].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => router.push(`/leads/${lead.id}`)}
                  className="hover:bg-gray-50/70 cursor-pointer transition-colors"
                >
                  {/* Nombre */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={fullName(lead)} url={lead.avatar_url ?? null} />
                      <div className="min-w-0">
                        <p className="font-medium text-gray-800 truncate max-w-[140px]">{fullName(lead)}</p>
                        {lead.email && (
                          <p className="text-[10px] text-gray-400 truncate max-w-[140px]">{lead.email}</p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Empresa */}
                  <td className="px-4 py-3">
                    <span className="text-gray-600 truncate max-w-[120px] block">
                      {lead.company?.name ?? lead.company_name ?? '—'}
                    </span>
                  </td>

                  {/* Estado */}
                  <td className="px-4 py-3">
                    <StatusBadge status={lead.status} />
                  </td>

                  {/* Score */}
                  <td className="px-4 py-3">
                    <ScoreBar score={lead.score ?? 0} />
                  </td>

                  {/* Fuente */}
                  <td className="px-4 py-3">
                    {lead.source ? <SourceBadge source={lead.source} /> : <span className="text-gray-300">—</span>}
                  </td>

                  {/* Asignado */}
                  <td className="px-4 py-3">
                    {lead.assignee ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={lead.assignee.full_name} url={lead.assignee.avatar_url} />
                        <span className="text-xs text-gray-700">{lead.assignee.full_name}</span>
                      </div>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>

                  {/* Fecha */}
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {formatDate(lead.created_at)}
                  </td>

                  {/* Acciones */}
                  <td className="px-4 py-3">
                    <Link
                      href={`/leads/${lead.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[10px] text-violet-500 hover:text-violet-700 font-medium"
                    >
                      Ver
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1 px-4 py-3 border-t border-gray-100">
          <button
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            const p = totalPages <= 7 ? i + 1
              : page <= 4 ? i + 1
              : page >= totalPages - 3 ? totalPages - 6 + i
              : page - 3 + i
            return (
              <button
                key={p}
                onClick={() => goToPage(p)}
                className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                  p === page
                    ? 'bg-violet-600 text-white'
                    : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                {p}
              </button>
            )
          })}
          <button
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
