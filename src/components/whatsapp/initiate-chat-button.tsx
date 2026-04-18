'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { initiateChat, acceptHandoff } from '@/lib/chat/bot-client'
import { MessageCircle } from 'lucide-react'

export function InitiateChatButton({
  leadId, contactId, profileId,
}: {
  leadId?: string
  contactId?: string
  profileId: string
}) {
  const router = useRouter()
  const [conv, setConv] = useState<{ id: string; status: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPending, startTransition] = useTransition()
  const supabase = createClient()

  useEffect(() => {
    let active = true
    async function check() {
      const col = leadId ? 'lead_id' : 'contact_id'
      const val = leadId ?? contactId
      if (!val) { if (active) setLoading(false); return }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from('whatsapp_conversations') as any)
        .select('id, status').eq(col, val).maybeSingle()
      if (active) { setConv(data ? { id: data.id, status: data.status } : null); setLoading(false) }
    }
    check()
    return () => { active = false }
  }, [leadId, contactId, supabase])

  function handleClick() {
    startTransition(async () => {
      try {
        if (conv) {
          // Si el bot está activo o en handoff → el agente toma control (desconecta el bot)
          const botStatuses = ['active', 'qualifying', 'collecting_email', 'booking_offered', 'booking_confirmed', 'human_handoff', 'bot_active']
          if (botStatuses.includes(conv.status)) {
            await acceptHandoff(conv.id, profileId)
          }
          router.push(`/chats?conv=${conv.id}`)
        } else {
          // No tiene conversación → iniciar una nueva (el bot queda desconectado)
          const res = await initiateChat({
            leadId: leadId ?? undefined,
            contactId: contactId ?? undefined,
            profileId,
          })
          router.push(`/chats?conv=${res.conversation_id}`)
        }
      } catch (e) {
        console.error('chat error:', e)
      }
    })
  }

  if (loading) return null

  return (
    <button onClick={handleClick} disabled={isPending}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 disabled:opacity-50">
      <MessageCircle className="w-3.5 h-3.5" />
      {isPending ? 'Abriendo...' : conv ? 'Abrir chat WhatsApp' : 'Iniciar chat WhatsApp'}
    </button>
  )
}
