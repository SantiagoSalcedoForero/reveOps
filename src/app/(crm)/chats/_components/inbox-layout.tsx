'use client'

import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ConversationList } from './conversation-list'
import { ChatPanel } from './chat-panel'
import { LeadInfoSidebar } from './lead-info-sidebar'
import { setAgentStatus } from '@/lib/chat/bot-client'
import { MessageCircle } from 'lucide-react'

export type InboxConvo = {
  conversation_id: string
  wa_phone_number: string
  wa_contact_name: string | null
  lead_id: string | null
  chat_status: string
  status: string
  final_score: number | null
  assigned_profile_id: string | null
  escalated_at: string | null
  agent_accepted_at: string | null
  closed_at: string | null
  close_reason: string | null
  lost_at: string | null
  last_message_at: string | null
  satisfaction_rating: number | null
  template_slug: string | null
  template_title: string | null
  context: Record<string, unknown> | null
  assigned_agent_name: string | null
  last_message_preview: string | null
}

type Tab = 'waiting' | 'active' | 'closed' | 'lost'

const TABS: { key: Tab; label: string; filter: (c: InboxConvo, myId: string) => boolean }[] = [
  { key: 'waiting', label: 'Esperando',  filter: c => c.status === 'human_handoff' && !c.closed_at && !c.lost_at },
  { key: 'active',  label: 'Activos',    filter: (c) => c.status === 'human_active' && !c.closed_at },
  { key: 'closed',  label: 'Cerrados',   filter: c => !!c.closed_at },
  { key: 'lost',    label: 'Perdidos',   filter: c => !!c.lost_at && !c.closed_at },
]

type ScheduleProfile = { id: string; full_name: string; email: string; scheduling_enabled: boolean }

interface Props {
  conversations: InboxConvo[]
  currentProfile: { id: string; fullName: string; email: string }
  profiles?: ScheduleProfile[]
}

export function InboxLayout({ conversations: initial, currentProfile, profiles }: Props) {
  const searchParams = useSearchParams()
  const urlConvId = searchParams.get('conv')
  const [convos, setConvos] = useState<InboxConvo[]>(initial)
  const [activeTab, setActiveTab] = useState<Tab>('waiting')
  const [selectedId, setSelectedId] = useState<string | null>(urlConvId)
  const [isOnline, setIsOnline] = useState(false)
  const supabase = createClient()

  // Auto-seleccionar y cambiar al tab correcto cuando llega ?conv=
  useEffect(() => {
    if (!urlConvId) return
    setSelectedId(urlConvId)
    const c = convos.find(x => x.conversation_id === urlConvId)
    if (c) {
      if (c.status === 'human_active' && !c.closed_at) setActiveTab('active')
      else if (c.closed_at) setActiveTab('closed')
      else if (c.lost_at) setActiveTab('lost')
      else if (c.status === 'human_handoff') setActiveTab('waiting')
      else setActiveTab('active')
    }
  }, [urlConvId, convos])

  // Realtime: nuevas convos + updates
  const prevWaitingRef = useRef<Set<string>>(new Set(
    initial.filter(c => c.status === 'human_handoff' && !c.closed_at && !c.lost_at).map(c => c.conversation_id)
  ))

  useEffect(() => {
    const channel = supabase
      .channel('inbox-realtime')
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'whatsapp_conversations',
      }, () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(supabase.from('agent_inbox') as any)
          .select('*')
          .order('last_message_at', { ascending: false, nullsFirst: false })
          .then(({ data }: { data: InboxConvo[] | null }) => {
            if (!data) return
            const newWaiting = new Set(
              data.filter(c => c.status === 'human_handoff' && !c.closed_at && !c.lost_at).map(c => c.conversation_id)
            )
            const hasNew = [...newWaiting].some(id => !prevWaitingRef.current.has(id))
            if (hasNew) {
              try {
                const ctx = new AudioContext()
                const osc = ctx.createOscillator()
                const gain = ctx.createGain()
                osc.connect(gain)
                gain.connect(ctx.destination)
                osc.frequency.value = 880
                gain.gain.value = 0.3
                osc.start()
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
                osc.stop(ctx.currentTime + 0.3)
              } catch {}
            }
            prevWaitingRef.current = newWaiting
            setConvos(data)
          })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [supabase])

  const filtered = useMemo(() => {
    const tab = TABS.find(t => t.key === activeTab)!
    return convos.filter(c => tab.filter(c, currentProfile.id))
  }, [convos, activeTab, currentProfile.id])

  const counts = useMemo(() => ({
    waiting: convos.filter(c => c.status === 'human_handoff' && !c.closed_at && !c.lost_at).length,
    active:  convos.filter(c => c.status === 'human_active' && !c.closed_at).length,
    closed:  convos.filter(c => !!c.closed_at).length,
    lost:    convos.filter(c => !!c.lost_at && !c.closed_at).length,
  }), [convos])

  const selected = convos.find(c => c.conversation_id === selectedId) ?? null

  const toggleOnline = useCallback(async () => {
    const next = !isOnline
    setIsOnline(next)
    try { await setAgentStatus(currentProfile.id, next) } catch { setIsOnline(!next) }
  }, [isOnline, currentProfile.id])

  const onConvoUpdated = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(supabase.from('agent_inbox') as any)
      .select('*')
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .then(({ data }: { data: InboxConvo[] | null }) => {
        if (data) setConvos(data)
      })
  }, [supabase])

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left sidebar: tabs + list */}
      <div className="w-80 flex flex-col border-r border-gray-200 bg-white shrink-0">
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-violet-500" />
            <h1 className="text-sm font-bold text-gray-900">Chats</h1>
          </div>
          <button onClick={toggleOnline}
            className={`text-[10px] font-medium px-2.5 py-1 rounded-full transition-colors ${
              isOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
            }`}>
            {isOnline ? '🟢 Online' : '⚫ Offline'}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100">
          {TABS.map(t => (
            <button key={t.key} onClick={() => { setActiveTab(t.key); setSelectedId(null) }}
              className={`flex-1 py-2 text-[10px] font-medium text-center relative transition-colors ${
                activeTab === t.key ? 'text-violet-600 border-b-2 border-violet-600' : 'text-gray-500 hover:text-gray-700'
              }`}>
              {t.label}
              {counts[t.key] > 0 && (
                <span className={`ml-1 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold ${
                  t.key === 'waiting' || t.key === 'lost' ? 'bg-red-500 text-white' : 'bg-gray-200 text-gray-600'
                }`}>
                  {counts[t.key]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* List */}
        <ConversationList
          conversations={filtered}
          selectedId={selectedId}
          onSelect={setSelectedId}
          tab={activeTab}
        />
      </div>

      {/* Center: chat panel */}
      <div className="flex-1 flex flex-col min-w-0">
        {selected ? (
          <ChatPanel
            conversation={selected}
            profileId={currentProfile.id}
            onUpdated={onConvoUpdated}
            profiles={profiles}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
            Selecciona una conversación
          </div>
        )}
      </div>

      {/* Right sidebar: lead info */}
      {selected?.lead_id && (
        <LeadInfoSidebar leadId={selected.lead_id} conversation={selected} />
      )}
    </div>
  )
}
