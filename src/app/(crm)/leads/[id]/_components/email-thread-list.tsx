'use client'

import { useState } from 'react'
import { Mail, ChevronDown, ChevronRight, ArrowDownLeft, ArrowUpRight, Send } from 'lucide-react'
import { ComposeEmailModal } from '@/components/email/compose-modal'

interface Message {
  id: string
  from_email: string
  subject: string
  snippet: string
  body_text: string
  direction: 'inbound' | 'outbound'
  sent_at: string
}

interface Thread {
  id: string
  gmail_thread_id: string
  subject: string | null
  participant_emails: string[]
  message_count: number
  last_message_at: string
  messages: Message[]
}

interface Props {
  leadEmail: string | null
  threads: Thread[]
}

function fmt(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

export function EmailThreadList({ leadEmail, threads }: Props) {
  const [composing, setComposing] = useState<{ threadId?: string | null } | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          Emails ({threads.length})
        </p>
        {leadEmail && (
          <button onClick={() => setComposing({ threadId: null })}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600 hover:text-violet-700">
            <Send className="w-3 h-3" />
            Redactar
          </button>
        )}
      </div>

      {threads.length === 0 ? (
        <div className="text-center py-6">
          <Mail className="w-6 h-6 text-gray-300 mx-auto mb-1" />
          <p className="text-xs text-gray-400">Sin emails vinculados</p>
          {leadEmail && <p className="text-[10px] text-gray-300 mt-0.5">Sincroniza desde Configuración</p>}
        </div>
      ) : (
        <ul className="divide-y divide-gray-50">
          {threads.map(t => {
            const isOpen = expanded === t.id
            const lastIn = t.messages?.some(m => m.direction === 'inbound')
            return (
              <li key={t.id} className="py-2">
                <button onClick={() => setExpanded(isOpen ? null : t.id)}
                  className="w-full flex items-start gap-2 text-left hover:bg-gray-50 px-1 py-1 rounded">
                  {isOpen ? <ChevronDown className="w-3 h-3 text-gray-400 mt-0.5" /> : <ChevronRight className="w-3 h-3 text-gray-400 mt-0.5" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {lastIn ? (
                        <ArrowDownLeft className="w-2.5 h-2.5 text-blue-500" />
                      ) : (
                        <ArrowUpRight className="w-2.5 h-2.5 text-green-500" />
                      )}
                      <p className="text-xs font-semibold text-gray-800 truncate">{t.subject || '(sin asunto)'}</p>
                      <span className="text-[9px] text-gray-400 ml-auto shrink-0">{fmt(t.last_message_at)}</span>
                    </div>
                    {!isOpen && t.messages?.[0] && (
                      <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1">{t.messages[0].snippet}</p>
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="pl-5 pt-2 space-y-2">
                    {t.messages?.map(m => (
                      <div key={m.id} className="bg-gray-50 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-1.5 mb-1">
                          {m.direction === 'inbound' ? (
                            <ArrowDownLeft className="w-2.5 h-2.5 text-blue-500" />
                          ) : (
                            <ArrowUpRight className="w-2.5 h-2.5 text-green-500" />
                          )}
                          <span className="text-[10px] font-medium text-gray-700">{m.from_email}</span>
                          <span className="text-[9px] text-gray-400 ml-auto">{fmt(m.sent_at)}</span>
                        </div>
                        <p className="text-[11px] text-gray-700 whitespace-pre-wrap line-clamp-6">{m.body_text || m.snippet}</p>
                      </div>
                    ))}
                    {leadEmail && (
                      <button onClick={() => setComposing({ threadId: t.gmail_thread_id })}
                        className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-1">
                        <Send className="w-2.5 h-2.5" />
                        Responder en este hilo
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {composing !== null && leadEmail && (
        <ComposeEmailModal
          defaultTo={leadEmail}
          threadId={composing.threadId ?? null}
          onClose={() => setComposing(null)}
        />
      )}
    </div>
  )
}
