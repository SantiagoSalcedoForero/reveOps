import { CheckCircle2, XCircle, Shield } from 'lucide-react'
import Link from 'next/link'
import { formatDateTime } from '@/lib/utils/time'

export interface ConsentRecord {
  id: string
  email: string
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
}

function anonymizeIp(ip: string | null): string {
  if (!ip) return '—'
  // IPv4: keep first 3 octets, mask last
  const parts = ip.split('.')
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`
  // IPv6: mask last segment
  if (ip.includes(':')) return ip.split(':').slice(0, -1).join(':') + ':xxxx'
  return ip
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return '—'
  const browser = /Edg/.test(ua) ? 'Edge'
    : /Chrome/.test(ua) ? 'Chrome'
    : /Firefox/.test(ua) ? 'Firefox'
    : /Safari/.test(ua) ? 'Safari'
    : 'Browser'
  const os = /Mac OS/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows'
    : /Linux/.test(ua) ? 'Linux'
    : /Android/.test(ua) ? 'Android'
    : /iPhone|iPad/.test(ua) ? 'iOS'
    : 'OS'
  return `${browser} en ${os}`
}

export function ConsentRecordCard({ record }: { record: ConsentRecord | null }) {
  if (!record) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Shield className="w-4 h-4 text-gray-400" />
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Consentimiento legal</h2>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
          <XCircle className="w-3 h-3" />
          Sin consentimiento registrado
        </span>
        <p className="text-[10px] text-gray-400 mt-2">Este lead no diligenció un formulario con aceptación de política de privacidad.</p>
      </div>
    )
  }

  const isRevoked = !!record.revoked_at

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="w-4 h-4 text-violet-500" />
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Consentimiento legal</h2>
      </div>

      {isRevoked ? (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
          <XCircle className="w-3 h-3" />
          Revocado el {formatDateTime(record.revoked_at!)}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
          <CheckCircle2 className="w-3 h-3" />
          Consentimiento registrado
        </span>
      )}

      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-50">
        <div>
          <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide">Aceptado el</p>
          <p className="text-xs text-gray-700">{formatDateTime(record.created_at)}</p>
        </div>
        <div>
          <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide">Versión política</p>
          <p className="text-xs text-gray-700">v{record.consent_version}</p>
        </div>
        <div>
          <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide">IP</p>
          <p className="text-xs text-gray-700 font-mono">{anonymizeIp(record.ip_address)}</p>
        </div>
        <div>
          <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide">Dispositivo</p>
          <p className="text-xs text-gray-700">{summarizeUserAgent(record.user_agent)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
          ✓ Política de privacidad
        </span>
        {record.accepted_data_processing && (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            ✓ Tratamiento de datos
          </span>
        )}
        {record.accepted_marketing && (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            ✓ Comunicaciones de marketing
          </span>
        )}
      </div>

      {record.page_url && (
        <p className="text-[10px] text-gray-400 truncate">
          URL: <span className="font-mono">{record.page_url}</span>
        </p>
      )}

      <Link href={`/politica-de-privacidad?v=${record.consent_version}`}
        className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600 hover:text-violet-700">
        Ver texto de política aceptada →
      </Link>
    </div>
  )
}
