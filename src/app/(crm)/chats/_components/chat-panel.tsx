'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { acceptHandoff, sendMessage, closeChat, reopenChat } from '@/lib/chat/bot-client'
import { markConversationAccepted } from '@/lib/chat/actions'
import type { InboxConvo } from './inbox-layout'
import { Send, PhoneOff, RotateCcw, MessageCircle, Calendar } from 'lucide-react'
import { ScheduleMeetingModal } from '@/app/(crm)/calendar/_components/schedule-meeting-modal'

type Msg = { id: string; role: string; content: string; sent_at: string; cost_usd?: number | null }

const CLOSE_REASONS = [
  { value: 'resolved', label: 'Resuelto' },
  { value: 'no_interest', label: 'Sin interés' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Otro' },
]

export function ChatPanel({
  conversation: c, profileId, onUpdated, profiles,
}: {
  conversation: InboxConvo
  profileId: string
  onUpdated: () => void
  profiles?: { id: string; full_name: string; email: string; scheduling_enabled: boolean }[]
}) {
  const [messages, setMessages] = useState<Msg[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [closeReason, setCloseReason] = useState('resolved')
  const [showSchedule, setShowSchedule] = useState(false)
  const [emailPrompt, setEmailPrompt] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [leadEmail, setLeadEmail] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const bottomRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  // Cargar email del lead
  useEffect(() => {
    if (!c.lead_id) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(supabase.from('leads') as any).select('email').eq('id', c.lead_id).single()
      .then(({ data }: { data: { email: string | null } | null }) => { setLeadEmail(data?.email ?? null) })
  }, [c.lead_id, supabase])

  // Load messages
  useEffect(() => {
    setLoading(true)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(supabase.from('whatsapp_messages') as any)
      .select('id, role, content, sent_at, cost_usd')
      .eq('conversation_id', c.conversation_id)
      .order('sent_at', { ascending: true })
      .then(({ data }: { data: Msg[] | null }) => {
        setMessages(data ?? [])
        setLoading(false)
      })
  }, [c.conversation_id, supabase])

  // Realtime messages + polling siempre activo como respaldo
  useEffect(() => {
    // Polling cada 2s — garantiza que los mensajes se vean sin importar si Realtime funciona
    const polling = setInterval(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from('whatsapp_messages') as any)
        .select('id, role, content, sent_at, cost_usd')
        .eq('conversation_id', c.conversation_id)
        .order('sent_at', { ascending: true })
      if (data) {
        setMessages(prev => {
          // Mantener mensajes optimistas (temp-*) que aún no tienen equivalente real
          const realIds = new Set((data as Msg[]).map(m => m.id))
          const pendingOptimistic = prev.filter(m => m.id.startsWith('temp-') && !(data as Msg[]).some(d => d.role === m.role && d.content === m.content))
          return [...(data as Msg[]), ...pendingOptimistic]
        })
      }
    }, 2000)

    // Realtime como canal adicional (si funciona, los mensajes llegan aún más rápido)
    const channel = supabase
      .channel(`chat-${c.conversation_id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'whatsapp_messages',
        filter: `conversation_id=eq.${c.conversation_id}`,
      }, (payload) => {
        const newMsg = payload.new as Msg
        setMessages(prev => {
          if (prev.some(m => m.id === newMsg.id)) return prev
          const withoutTemp = prev.filter(m => !(m.id.startsWith('temp-') && m.role === newMsg.role && m.content === newMsg.content))
          return [...withoutTemp, newMsg]
        })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      clearInterval(polling)
    }
  }, [c.conversation_id, supabase])

  // Dedup: el bot a veces inserta el mismo mensaje 2 veces (webhook duplicado de Meta)
  const dedupedMessages = useMemo(() => {
    const result: Msg[] = []
    for (const m of messages) {
      const isDup = result.some(prev =>
        prev.role === m.role &&
        prev.content === m.content &&
        Math.abs(new Date(prev.sent_at).getTime() - new Date(m.sent_at).getTime()) < 5000
      )
      if (!isDup) result.push(m)
    }
    return result
  }, [messages])

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [dedupedMessages.length])

  function handleAccept() {
    startTransition(async () => {
      try {
        await acceptHandoff(c.conversation_id, profileId)
        await markConversationAccepted(c.conversation_id)
        onUpdated()
      } catch (e) { console.error(e) }
    })
  }

  function handleSend(e?: React.FormEvent) {
    e?.preventDefault()
    const msg = text.trim()
    if (!msg) return

    // Optimistic: mostrar el mensaje del agente inmediatamente
    const optimisticMsg: Msg = {
      id: `temp-${Date.now()}`,
      role: 'agent',
      content: msg,
      sent_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimisticMsg])
    setText('')

    startTransition(async () => {
      try {
        if (!c.agent_accepted_at) {
          await acceptHandoff(c.conversation_id, profileId)
          await markConversationAccepted(c.conversation_id)
        }
        await sendMessage(c.conversation_id, profileId, msg)
      } catch (e) {
        // Quitar el mensaje optimista si falló
        setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id))
        setText(msg)
        console.error('sendMessage error:', e)
        alert(e instanceof Error ? e.message : 'No se pudo enviar el mensaje')
      }
    })
  }

  function handleScheduleClick() {
    if (!leadEmail) {
      setEmailPrompt(true)
      return
    }
    setShowSchedule(true)
  }

  function handleSaveEmailAndSchedule() {
    const email = emailDraft.trim()
    if (!email || !c.lead_id) return
    startTransition(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from('leads') as any).update({ email }).eq('id', c.lead_id)
      setLeadEmail(email)
      setEmailPrompt(false)
      setShowSchedule(true)
    })
  }

  function handleClose() {
    startTransition(async () => {
      try {
        await closeChat(c.conversation_id, profileId, closeReason, true)
        setShowCloseModal(false)
        onUpdated()
      } catch (e) { console.error(e) }
    })
  }

  function handleReopen() {
    startTransition(async () => {
      try {
        await reopenChat(c.conversation_id, profileId)
        onUpdated()
      } catch (e) { console.error(e) }
    })
  }

  const isAgentActive    = c.status === 'human_active' && !c.closed_at
  const isWaiting        = c.status === 'human_handoff' && !c.closed_at && !c.lost_at
  const isClosed         = !!c.closed_at
  const isLost           = !!c.lost_at && !c.closed_at
  const isBotActive      = !isAgentActive && !isWaiting && !isClosed && !isLost
  const name             = c.wa_contact_name || `+${c.wa_phone_number}`

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-white flex items-center justify-between shrink-0">
        <div>
          <p className="text-sm font-medium text-gray-900">{name}</p>
          <p className="text-[10px] text-gray-500">+{c.wa_phone_number} · {c.status}</p>
        </div>
        <div className="flex gap-1.5">
          {isAgentActive && (
            <>
              <button onClick={handleScheduleClick} disabled={isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border border-violet-200 text-violet-600 hover:bg-violet-50">
                <Calendar className="w-3 h-3" /> Agendar
              </button>
              <button onClick={() => setShowCloseModal(true)} disabled={isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border border-red-200 text-red-600 hover:bg-red-50">
                <PhoneOff className="w-3 h-3" /> Cerrar
              </button>
            </>
          )}
          {(isClosed || isLost) && (
            <button onClick={handleReopen} disabled={isPending}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-lg border border-violet-200 text-violet-600 hover:bg-violet-50">
              <RotateCcw className="w-3 h-3" /> {isLost ? 'Rescatar' : 'Reabrir'}
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-gray-50/30">
        {loading ? (
          <p className="text-xs text-gray-400 text-center py-4">Cargando mensajes...</p>
        ) : dedupedMessages.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">Sin mensajes aún</p>
        ) : dedupedMessages.map(m => <MsgBubble key={m.id} msg={m} />)}
        <div ref={bottomRef} />
      </div>

      {/* Composer / Actions */}
      {isWaiting && (
        <div className="px-4 py-3 border-t border-gray-200 bg-white">
          <button onClick={handleAccept} disabled={isPending}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium rounded-lg disabled:opacity-50">
            <MessageCircle className="w-4 h-4" />
            {isPending ? 'Tomando...' : 'Tomar conversación'}
          </button>
        </div>
      )}

      {isAgentActive && (
        <form onSubmit={handleSend} className="flex items-end gap-2 px-3 py-2 border-t border-gray-200 bg-white shrink-0">
          <textarea
            rows={2}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
            placeholder="Escribe al lead... (Enter para enviar)"
            className="flex-1 resize-none border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400"
            disabled={isPending}
          />
          <button type="submit" disabled={isPending || !text.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50">
            <Send className="w-3 h-3" />
          </button>
        </form>
      )}

      {isBotActive && (
        <div className="px-4 py-3 border-t border-gray-200 bg-white space-y-2">
          <p className="text-[10px] text-gray-500 text-center">🤖 El bot está manejando esta conversación</p>
          <button onClick={handleAccept} disabled={isPending}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg disabled:opacity-50">
            <MessageCircle className="w-3.5 h-3.5" />
            {isPending ? 'Tomando...' : 'Tomar control (desconectar bot)'}
          </button>
        </div>
      )}

      {(isClosed || isLost) && (
        <div className="px-4 py-2 text-[10px] text-gray-500 border-t border-gray-100 bg-gray-50/50 text-center">
          Conversación {isClosed ? 'cerrada' : 'perdida'}
          {c.close_reason && <span> · {c.close_reason}</span>}
          {c.satisfaction_rating != null && <span> · ⭐ {c.satisfaction_rating}/5</span>}
        </div>
      )}

      {/* Close modal */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setShowCloseModal(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-gray-900 mb-3">Cerrar conversación</h3>
            <p className="text-xs text-gray-500 mb-3">Se enviará una encuesta de satisfacción al lead por WhatsApp.</p>
            <select value={closeReason} onChange={e => setCloseReason(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg mb-3 outline-none focus:border-violet-400 text-gray-900 bg-white">
              {CLOSE_REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <div className="flex gap-2">
              <button onClick={() => setShowCloseModal(false)}
                className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Cancelar
              </button>
              <button onClick={handleClose} disabled={isPending}
                className="flex-1 py-2 text-xs font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg disabled:opacity-50">
                {isPending ? 'Cerrando...' : 'Cerrar chat'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Email prompt */}
      {emailPrompt && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={() => setEmailPrompt(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-gray-900 mb-2">Correo del lead</h3>
            <p className="text-xs text-gray-500 mb-3">
              Para agendar la reunión necesitamos el correo. Se guardará en el lead.
            </p>
            <input
              autoFocus
              type="email"
              value={emailDraft}
              onChange={e => setEmailDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSaveEmailAndSchedule() }}
              placeholder="correo@empresa.com"
              className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 mb-3 text-gray-900"
            />
            <div className="flex gap-2">
              <button onClick={() => setEmailPrompt(false)}
                className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                Cancelar
              </button>
              <button onClick={handleSaveEmailAndSchedule}
                disabled={isPending || !emailDraft.trim() || !emailDraft.includes('@')}
                className="flex-1 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg disabled:opacity-50">
                {isPending ? 'Guardando...' : 'Guardar y agendar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule meeting modal */}
      {showSchedule && profiles && (
        <ScheduleMeetingModal
          profiles={profiles}
          leads={[]}
          contacts={[]}
          defaultDealId={null}
          defaultTitle={`Reunión — ${name}`}
          defaultLink={c.lead_id ? { type: 'lead', id: c.lead_id, name } : null}
          defaultEmail={leadEmail}
          onClose={() => setShowSchedule(false)}
        />
      )}
    </div>
  )
}

function MsgBubble({ msg }: { msg: Msg }) {
  const isUser = msg.role === 'user'
  const isAgent = msg.role === 'agent'
  return (
    <div className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
      <div className={`max-w-[75%] rounded-lg px-3 py-2 text-xs ${
        isUser ? 'bg-white border border-gray-200 text-gray-800'
        : isAgent ? 'bg-violet-600 text-white'
        : 'bg-emerald-600 text-white'
      }`}>
        <div className="text-[9px] opacity-70 mb-0.5">
          {isUser ? 'Lead' : isAgent ? 'Agente' : 'Bot'} · {new Date(msg.sent_at).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="whitespace-pre-wrap">{msg.content}</div>
      </div>
    </div>
  )
}
