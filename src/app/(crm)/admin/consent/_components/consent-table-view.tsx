'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, Download, CheckCircle2, XCircle, Trash2, AlertTriangle } from 'lucide-react'
import { formatDateTime } from '@/lib/utils/time'
import { deleteConsentRecord } from '@/lib/consent/actions'

interface Record {
  id: string
  email: string
  lead_id: string | null
  contact_id: string | null
  consent_version: string
  consent_text_hash: string
  accepted_privacy_policy: boolean
  accepted_data_processing: boolean
  accepted_marketing: boolean
  ip_address: string | null
  user_agent: string | null
  page_url: string | null
  source: string | null
  revoked_at: string | null
  revoked_reason: string | null
  created_at: string
  lead?: { id: string; first_name: string; last_name: string | null } | null
}

function anonymizeIp(ip: string | null): string {
  if (!ip) return '—'
  const parts = ip.split('.')
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`
  if (ip.includes(':')) return ip.split(':').slice(0, -1).join(':') + ':xxxx'
  return ip
}

function escapeCsv(v: string | null | undefined): string {
  if (v == null) return ''
  const s = String(v)
  if (/[,"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

function downloadCsv(records: Record[]) {
  const headers = [
    'created_at', 'email', 'consent_version', 'consent_text_hash',
    'accepted_privacy_policy', 'accepted_data_processing', 'accepted_marketing',
    'ip_address', 'user_agent', 'page_url', 'source',
    'revoked_at', 'revoked_reason', 'lead_id', 'contact_id', 'id',
  ]
  const rows = records.map(r => [
    r.created_at, r.email, r.consent_version, r.consent_text_hash,
    String(r.accepted_privacy_policy), String(r.accepted_data_processing), String(r.accepted_marketing),
    r.ip_address, r.user_agent, r.page_url, r.source,
    r.revoked_at, r.revoked_reason, r.lead_id, r.contact_id, r.id,
  ].map(escapeCsv).join(','))
  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `consent_records_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function ConsentTableView({ records }: { records: Record[] }) {
  const [search, setSearch] = useState('')
  const [versionFilter, setVersionFilter] = useState('')
  const [toDelete, setToDelete] = useState<Record | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function openDelete(r: Record) {
    setToDelete(r)
    setStep(1)
    setConfirmEmail('')
    setError(null)
  }
  function closeDelete() {
    if (isPending) return
    setToDelete(null)
    setStep(1)
    setConfirmEmail('')
    setError(null)
  }
  function handleConfirmDelete() {
    if (!toDelete) return
    setError(null)
    startTransition(async () => {
      const res = await deleteConsentRecord(toDelete.id, confirmEmail)
      if (!res.ok) {
        setError(res.error ?? 'Error al eliminar')
        return
      }
      closeDelete()
      router.refresh()
    })
  }

  const versions = useMemo(() => {
    const set = new Set<string>()
    records.forEach(r => set.add(r.consent_version))
    return Array.from(set).sort()
  }, [records])

  const filtered = useMemo(() => {
    let r = records
    if (search.trim()) {
      const q = search.toLowerCase()
      r = r.filter(x => x.email.toLowerCase().includes(q))
    }
    if (versionFilter) r = r.filter(x => x.consent_version === versionFilter)
    return r
  }, [records, search, versionFilter])

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 mb-3 flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por email..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500" />
        </div>
        <select value={versionFilter} onChange={e => setVersionFilter(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-violet-400 text-gray-700 bg-white">
          <option value="">Todas las versiones</option>
          {versions.map(v => <option key={v} value={v}>v{v}</option>)}
        </select>
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} registros</span>
        <button onClick={() => downloadCsv(filtered)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-600 hover:bg-violet-50 border border-violet-200 rounded-lg">
          <Download className="w-3.5 h-3.5" />
          Exportar CSV
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-10 text-center">
          <p className="text-sm text-gray-400">Sin registros</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Email</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Lead</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Aceptado</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Versión</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">IP</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Tipos</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Fuente</th>
                <th className="px-3 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase">Estado</th>
                <th className="px-3 py-2.5 text-right text-[10px] font-semibold text-gray-400 uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-3 py-2 text-gray-700 font-medium">{r.email}</td>
                  <td className="px-3 py-2">
                    {r.lead ? (
                      <Link href={`/leads/${r.lead.id}`} className="text-violet-600 hover:underline">
                        {[r.lead.first_name, r.lead.last_name].filter(Boolean).join(' ')}
                      </Link>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                  <td className="px-3 py-2 text-gray-700">v{r.consent_version}</td>
                  <td className="px-3 py-2 text-gray-500 font-mono text-[10px]">{anonymizeIp(r.ip_address)}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-0.5">
                      {r.accepted_privacy_policy && <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700">Privacidad</span>}
                      {r.accepted_data_processing && <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Datos</span>}
                      {r.accepted_marketing && <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">Marketing</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-gray-500">{r.source ?? '—'}</td>
                  <td className="px-3 py-2">
                    {r.revoked_at ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.5 rounded-full">
                        <XCircle className="w-2.5 h-2.5" />
                        Revocado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Activo
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => openDelete(r)}
                      title="Eliminar permanentemente"
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-red-600 hover:bg-red-50 border border-red-200 rounded px-1.5 py-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {toDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={closeDelete}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-start gap-3 mb-4">
              <div className="shrink-0 w-10 h-10 bg-red-50 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Eliminar consentimiento</h3>
                <p className="text-xs text-gray-500 mt-0.5">{toDelete.email}</p>
              </div>
            </div>

            {step === 1 && (
              <>
                <div className="space-y-3 text-sm text-gray-700 mb-5">
                  <p className="font-semibold text-red-700">Esta acción es irreversible.</p>
                  <p>
                    Eliminar este registro borra la <b>evidencia legal</b> de consentimiento
                    (GDPR, Ley 1581 de Colombia, CCPA, LGPD). Sin este registro no podrás
                    demostrar que el titular autorizó el tratamiento de sus datos.
                  </p>
                  <p className="text-xs text-gray-500">
                    Solo continúa si: (a) el titular solicitó ejercer su derecho al olvido, o
                    (b) el registro es un error evidente de captura.
                  </p>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={closeDelete}
                    className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 rounded-lg">
                    Cancelar
                  </button>
                  <button onClick={() => setStep(2)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg">
                    Entiendo, continuar
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="space-y-3 text-sm text-gray-700 mb-4">
                  <p>
                    Para confirmar, escribe el email del titular:{' '}
                    <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">{toDelete.email}</span>
                  </p>
                  <input
                    value={confirmEmail}
                    onChange={e => setConfirmEmail(e.target.value)}
                    placeholder={toDelete.email}
                    autoFocus
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-red-400 text-gray-900 placeholder:text-gray-400"
                  />
                  {error && <p className="text-xs text-red-600">{error}</p>}
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setStep(1)} disabled={isPending}
                    className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 rounded-lg disabled:opacity-50">
                    Atrás
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    disabled={isPending || confirmEmail.trim().toLowerCase() !== toDelete.email.toLowerCase()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3 h-3" />
                    {isPending ? 'Eliminando...' : 'Eliminar permanentemente'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
