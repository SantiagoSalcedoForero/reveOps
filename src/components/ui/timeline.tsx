'use client'

import { useState } from 'react'
import {
  Mail, MessageCircle, Calendar, FileText, Paperclip,
  ArrowRight, DollarSign, UserCheck, TrendingUp, Activity, Phone,
  X, Download, ExternalLink,
} from 'lucide-react'

export interface ActivityItem {
  id: string
  activity_type: string
  title: string
  description: string | null
  is_bot_activity: boolean
  occurred_at: string
  performer?: { full_name: string } | null
  // Email-specific fields (when activity_type is email_*)
  metadata?: {
    file_url?: string
    file_name?: string
    mime_type?: string
    document_type?: string
    size_bytes?: number
    [k: string]: unknown
  } | null
  // Email message reference (filled by parent if available)
  email_message?: {
    id: string
    from_email: string
    to_emails: string[] | null
    subject: string | null
    body_text: string | null
    snippet: string | null
    sent_at: string
  } | null
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  email_sent:         Mail,
  email_received:     Mail,
  whatsapp_message:   MessageCircle,
  meeting_scheduled:  Calendar,
  meeting_completed:  Calendar,
  meeting_cancelled:  Calendar,
  note:               FileText,
  phone_call:         Phone,
  document_uploaded:  Paperclip,
  quotation_uploaded: Paperclip,
  stage_changed:      ArrowRight,
  deal_created:       DollarSign,
  lead_converted:     UserCheck,
  score_updated:      TrendingUp,
}

const COLOR_MAP: Record<string, string> = {
  email_sent:         'bg-blue-50  text-blue-500',
  email_received:     'bg-blue-50  text-blue-500',
  whatsapp_message:   'bg-green-50 text-green-500',
  meeting_scheduled:  'bg-violet-50 text-violet-500',
  meeting_completed:  'bg-violet-50 text-violet-500',
  meeting_cancelled:  'bg-red-50   text-red-400',
  note:               'bg-amber-50 text-amber-500',
  phone_call:         'bg-orange-50 text-orange-500',
  document_uploaded:  'bg-gray-100 text-gray-500',
  quotation_uploaded: 'bg-gray-100 text-gray-500',
  stage_changed:      'bg-zinc-100 text-zinc-500',
  deal_created:       'bg-teal-50  text-teal-500',
  lead_converted:     'bg-green-50 text-green-500',
  score_updated:      'bg-amber-50 text-amber-500',
}

function fmtDateTime(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

function fmtBytes(b?: number) {
  if (!b) return ''
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

interface TimelineProps {
  activities: ActivityItem[]
}

export function Timeline({ activities }: TimelineProps) {
  const [openEmail, setOpenEmail] = useState<ActivityItem | null>(null)

  if (!activities.length) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center mb-2">
          <Activity className="w-4 h-4 text-gray-300" />
        </div>
        <p className="text-xs font-medium text-gray-400">Sin actividad registrada aún</p>
        <p className="text-[10px] text-gray-300 mt-0.5">Las acciones aparecerán aquí</p>
      </div>
    )
  }

  return (
    <>
      <div className="relative">
        <div className="absolute left-[16px] top-0 bottom-0 w-px bg-gray-100" />
        <ol className="space-y-4">
          {activities.map((act) => {
            const Icon  = ICON_MAP[act.activity_type]  ?? Activity
            const color = COLOR_MAP[act.activity_type] ?? 'bg-gray-100 text-gray-400'

            const isEmail = act.activity_type === 'email_sent' || act.activity_type === 'email_received'
            const fileUrl = act.metadata?.file_url as string | undefined
            const fileName = act.metadata?.file_name as string | undefined
            const isClickable = isEmail || !!fileUrl

            return (
              <li key={act.id} className="flex gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 ${color}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 pt-1 min-w-0">
                  {isEmail ? (
                    <button onClick={() => setOpenEmail(act)}
                      className="text-left hover:bg-gray-50 -mx-2 px-2 py-1 rounded transition-colors w-full">
                      <p className="text-xs font-medium text-gray-800 leading-snug truncate">{act.title}</p>
                      {act.description && (
                        <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{act.description}</p>
                      )}
                      <p className="text-[10px] text-violet-500 mt-1 inline-flex items-center gap-0.5">
                        Ver email completo →
                      </p>
                    </button>
                  ) : (
                    <>
                      <p className="text-xs font-medium text-gray-800 leading-snug">{act.title}</p>
                      {act.description && (
                        <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{act.description}</p>
                      )}
                      {fileUrl && (
                        <a href={fileUrl} target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-violet-600 hover:underline mt-1 bg-violet-50 px-2 py-1 rounded">
                          <Download className="w-2.5 h-2.5" />
                          {fileName ?? 'Abrir archivo'}
                          {act.metadata?.size_bytes ? <span className="text-gray-400"> · {fmtBytes(act.metadata.size_bytes as number)}</span> : null}
                        </a>
                      )}
                    </>
                  )}
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {act.is_bot_activity ? 'Bot' : (act.performer?.full_name ?? 'Sistema')}
                    {' · '}
                    {fmtDateTime(act.occurred_at)}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Email detail modal */}
      {openEmail && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) setOpenEmail(null) }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Mail className={`w-4 h-4 ${openEmail.activity_type === 'email_sent' ? 'text-green-500' : 'text-blue-500'}`} />
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {openEmail.email_message?.subject ?? openEmail.title}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {openEmail.activity_type === 'email_sent' ? 'Enviado' : 'Recibido'}
                    {' · '}
                    {fmtDateTime(openEmail.email_message?.sent_at ?? openEmail.occurred_at)}
                  </p>
                </div>
              </div>
              <button onClick={() => setOpenEmail(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              {openEmail.email_message ? (
                <>
                  <div className="space-y-1 pb-3 border-b border-gray-100 mb-4">
                    <p className="text-[11px] text-gray-500">
                      <span className="font-semibold text-gray-700">De:</span> {openEmail.email_message.from_email}
                    </p>
                    {openEmail.email_message.to_emails && openEmail.email_message.to_emails.length > 0 && (
                      <p className="text-[11px] text-gray-500">
                        <span className="font-semibold text-gray-700">Para:</span> {openEmail.email_message.to_emails.join(', ')}
                      </p>
                    )}
                  </div>
                  <pre className="text-xs text-gray-700 whitespace-pre-wrap font-sans leading-relaxed">
                    {openEmail.email_message.body_text || openEmail.email_message.snippet || '(sin contenido)'}
                  </pre>
                </>
              ) : (
                <p className="text-xs text-gray-500">{openEmail.description ?? 'Email sin contenido capturado.'}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
