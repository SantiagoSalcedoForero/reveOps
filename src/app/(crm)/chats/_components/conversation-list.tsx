'use client'

import type { InboxConvo } from './inbox-layout'
import { Clock, Star } from 'lucide-react'

function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  const min = Math.floor(ms / 60000)
  if (min < 1)  return 'ahora'
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

export function ConversationList({
  conversations, selectedId, onSelect, tab,
}: {
  conversations: InboxConvo[]
  selectedId: string | null
  onSelect: (id: string) => void
  tab: string
}) {
  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-gray-400 p-4">
        Sin conversaciones
      </div>
    )
  }

  return (
    <ul className="flex-1 overflow-y-auto">
      {conversations.map(c => {
        const isSelected = c.conversation_id === selectedId
        const name = c.wa_contact_name || `+${c.wa_phone_number}`
        const waitMs = c.escalated_at ? Date.now() - new Date(c.escalated_at).getTime() : 0
        const isUrgent = tab === 'waiting' && waitMs > 30 * 60_000

        return (
          <li key={c.conversation_id}>
            <button
              onClick={() => onSelect(c.conversation_id)}
              className={`w-full text-left px-4 py-3 border-b border-gray-50 transition-colors ${
                isSelected ? 'bg-violet-50' : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-gray-800 truncate">{name}</p>
                  <p className="text-[10px] text-gray-500 truncate mt-0.5">
                    {c.last_message_preview ?? 'Sin mensajes'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {c.last_message_at && (
                    <span className="text-[10px] text-gray-400">{timeAgo(c.last_message_at)}</span>
                  )}
                  {c.final_score != null && c.final_score > 0 && (
                    <p className="text-[9px] text-violet-600 mt-0.5">{c.final_score}/15</p>
                  )}
                </div>
              </div>

              {/* Badges */}
              <div className="flex gap-1 mt-1 flex-wrap">
                {tab === 'waiting' && c.escalated_at && (
                  <span className={`inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full ${
                    isUrgent ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                    <Clock className="w-2.5 h-2.5" />
                    {timeAgo(c.escalated_at)}
                  </span>
                )}
                {c.template_slug && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600">
                    📄 {c.template_title || c.template_slug}
                  </span>
                )}
                {tab === 'closed' && c.satisfaction_rating != null && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                    <Star className="w-2.5 h-2.5" /> {c.satisfaction_rating}/5
                  </span>
                )}
                {tab === 'closed' && c.close_reason && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">
                    {c.close_reason}
                  </span>
                )}
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
