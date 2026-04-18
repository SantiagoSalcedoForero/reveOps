'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TakeConversationButton } from './take-conversation-button'
import { AgentChatComposer } from './agent-chat-composer'
import { BotCostBadge } from './bot-cost-badge'
import { MessageCircle } from 'lucide-react'

type Message = {
  id: string
  conversation_id: string
  role: 'user' | 'bot' | 'agent' | string
  content: string
  sent_at: string
  cost_usd?: number | null
  input_tokens?: number | null
  output_tokens?: number | null
}

type Conversation = {
  id: string
  wa_phone_number: string
  wa_contact_name: string | null
  lead_id: string | null
  status: string
  final_score: number | null
  assigned_profile_id: string | null
  started_at: string
}

export function WhatsAppConversationPanel({
  leadId, currentProfileId,
}: {
  leadId: string
  currentProfileId: string
}) {
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  // Cargar conversación inicial
  useEffect(() => {
    let active = true
    async function load() {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: conv } = await (supabase.from('whatsapp_conversations') as any)
        .select('*').eq('lead_id', leadId).maybeSingle()

      if (!active) return

      if (conv) {
        setConversation(conv as Conversation)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: msgs } = await (supabase.from('whatsapp_messages') as any)
          .select('*').eq('conversation_id', conv.id).order('sent_at', { ascending: true })
        if (active) setMessages((msgs || []) as Message[])
      }
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [leadId, supabase])

  // Realtime
  useEffect(() => {
    if (!conversation) return
    const channel = supabase
      .channel(`wa-conv-${conversation.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'whatsapp_messages',
        filter: `conversation_id=eq.${conversation.id}`,
      }, (payload) => {
        setMessages(prev => [...prev, payload.new as Message])
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'whatsapp_conversations',
        filter: `id=eq.${conversation.id}`,
      }, (payload) => {
        setConversation(c => c ? { ...c, ...(payload.new as Conversation) } : c)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [conversation, supabase])

  // Scroll al final
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  if (loading) {
    return <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 text-xs text-gray-500">Cargando conversación…</div>
  }

  if (!conversation) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <div className="flex items-center gap-2 mb-2">
          <MessageCircle className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">WhatsApp</p>
        </div>
        <p className="text-xs text-gray-400">Este lead aún no ha conversado con el bot.</p>
      </div>
    )
  }

  const isAgentActive    = conversation.status === 'human_active'
  const isHandoffPending = conversation.status === 'human_handoff'

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50/50">
        <div>
          <div className="text-xs font-medium text-gray-800">
            <MessageCircle className="inline w-3 h-3 mr-1 text-emerald-500" />
            {conversation.wa_contact_name || 'Lead'} ·{' '}
            <span className="text-gray-500">+{conversation.wa_phone_number}</span>
          </div>
          <div className="flex gap-1.5 mt-1 text-[10px] flex-wrap">
            <StatusBadge status={conversation.status} />
            {conversation.final_score !== null && (
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                Score: {conversation.final_score}/15
              </span>
            )}
            <BotCostBadge conversationId={conversation.id} />
          </div>
        </div>
        {isHandoffPending && (
          <TakeConversationButton conversationId={conversation.id} profileId={currentProfileId} />
        )}
      </div>

      {/* Mensajes */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 max-h-[500px] bg-gray-50/30">
        {messages.map(m => <MessageBubble key={m.id} msg={m} />)}
        <div ref={bottomRef} />
      </div>

      {/* Composer o estado */}
      {isAgentActive && (
        <AgentChatComposer conversationId={conversation.id} profileId={currentProfileId} />
      )}
      {!isAgentActive && !isHandoffPending && (
        <div className="px-4 py-2 text-[10px] text-gray-500 border-t border-gray-100 bg-gray-50/50">
          🤖 El bot está manejando esta conversación. Para intervenir, hay que hacer handoff.
        </div>
      )}
    </div>
  )
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser  = msg.role === 'user'
  const isAgent = msg.role === 'agent'
  const roleLabel = isUser ? 'Lead' : isAgent ? 'Agente' : 'Bot'

  return (
    <div className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
      <div className={`max-w-[75%] rounded-lg px-3 py-2 text-xs ${
        isUser ? 'bg-white border border-gray-200 text-gray-800'
        : isAgent ? 'bg-violet-600 text-white'
        : 'bg-emerald-600 text-white'
      }`}>
        <div className="text-[9px] opacity-70 mb-0.5">
          {roleLabel} · {new Date(msg.sent_at).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota' })}
        </div>
        <div className="whitespace-pre-wrap">{msg.content}</div>
        {msg.cost_usd && Number(msg.cost_usd) > 0 && (
          <div className="text-[9px] opacity-60 mt-1">
            ${Number(msg.cost_usd).toFixed(5)} · in:{msg.input_tokens} out:{msg.output_tokens}
          </div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active:            { label: 'Activa',            cls: 'bg-gray-100 text-gray-700' },
    qualifying:        { label: 'Calificando',       cls: 'bg-amber-50 text-amber-700 border border-amber-100' },
    collecting_email:  { label: 'Pidiendo correo',   cls: 'bg-amber-50 text-amber-700 border border-amber-100' },
    booking_offered:   { label: 'Horarios enviados', cls: 'bg-violet-50 text-violet-700 border border-violet-100' },
    booking_confirmed: { label: 'Agendado ✓',        cls: 'bg-emerald-50 text-emerald-700 border border-emerald-100' },
    human_handoff:    { label: 'Esperando humano',  cls: 'bg-red-50 text-red-700 border border-red-100' },
    human_active:      { label: 'Agente activo',     cls: 'bg-blue-50 text-blue-700 border border-blue-100' },
  }
  const s = map[status] || { label: status, cls: 'bg-gray-100 text-gray-700' }
  return <span className={`px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
}
