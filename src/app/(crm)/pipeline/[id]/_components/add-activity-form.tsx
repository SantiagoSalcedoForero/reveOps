'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addDealActivity } from '@/lib/pipeline/actions'
import { StickyNote, Phone, Users, MessageCircle, Send } from 'lucide-react'

type ActivityType = 'note' | 'call' | 'meeting_completed' | 'whatsapp_message'

const TYPES: { value: ActivityType; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { value: 'note',              label: 'Nota',     icon: StickyNote,    color: 'amber' },
  { value: 'call',              label: 'Llamada',  icon: Phone,         color: 'blue' },
  { value: 'meeting_completed', label: 'Reunión',  icon: Users,         color: 'violet' },
  { value: 'whatsapp_message',  label: 'WhatsApp', icon: MessageCircle, color: 'green' },
]

interface Contact { id: string; first_name: string | null; last_name: string | null }

export function AddActivityForm({
  dealId, contacts,
}: {
  dealId: string
  contacts: Contact[]
}) {
  const router = useRouter()
  const [type, setType]             = useState<ActivityType>('note')
  const [description, setDescription] = useState('')
  const [contactId, setContactId]   = useState('')
  const [occurredAt, setOccurredAt] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!description.trim()) return
    startTransition(async () => {
      try {
        await addDealActivity(dealId, {
          activity_type: type,
          description,
          contact_id: contactId || null,
          occurred_at: occurredAt || null,
        })
        setDescription('')
        setContactId('')
        setOccurredAt('')
        setError(null)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error')
      }
    })
  }

  const selectedType = TYPES.find(t => t.value === type)!
  const Icon = selectedType.icon

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      {/* Type selector */}
      <div className="flex gap-1.5 flex-wrap">
        {TYPES.map(t => {
          const active = type === t.value
          const TIcon = t.icon
          return (
            <button key={t.value} type="button" onClick={() => setType(t.value)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full border transition-colors ${
                active
                  ? `bg-${t.color}-600 text-white border-${t.color}-600`
                  : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
              }`}
              style={active ? {
                backgroundColor: {amber:'#d97706',blue:'#2563eb',violet:'#7c3aed',green:'#059669'}[t.color],
                borderColor:     {amber:'#d97706',blue:'#2563eb',violet:'#7c3aed',green:'#059669'}[t.color],
              } : undefined}>
              <TIcon className="w-3 h-3" />
              {t.label}
            </button>
          )
        })}
      </div>

      <textarea
        value={description}
        onChange={e => setDescription(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit(e as any) }}
        placeholder={`Escribe ${selectedType.label.toLowerCase()}... (Cmd+Enter para guardar)`}
        rows={3}
        className="w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 resize-none text-gray-900 placeholder:text-gray-400"
      />

      <div className="grid grid-cols-2 gap-2">
        <select value={contactId} onChange={e => setContactId(e.target.value)}
          className="text-[11px] px-2 py-1.5 border border-gray-200 rounded-md bg-white text-gray-700 outline-none focus:border-violet-400">
          <option value="">Sin contacto específico</option>
          {contacts.map(c => (
            <option key={c.id} value={c.id}>
              Con: {[c.first_name, c.last_name].filter(Boolean).join(' ') || 'Contacto'}
            </option>
          ))}
        </select>
        <input type="datetime-local" value={occurredAt} onChange={e => setOccurredAt(e.target.value)}
          className="text-[11px] px-2 py-1.5 border border-gray-200 rounded-md text-gray-700 outline-none focus:border-violet-400"
          title="Cuándo ocurrió (default: ahora)" />
      </div>

      <div className="flex items-center justify-between">
        {error
          ? <span className="text-[10px] text-red-500">{error}</span>
          : <span className="text-[10px] text-gray-400">Cmd/Ctrl + Enter para guardar</span>}
        <button type="submit" disabled={isPending || !description.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs font-medium rounded-lg">
          <Send className="w-3 h-3" />
          {isPending ? 'Guardando...' : `Registrar ${selectedType.label.toLowerCase()}`}
        </button>
      </div>
    </form>
  )
}
