'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, MessageCircle, Calendar, Mail, Send, Phone } from 'lucide-react'

const ACTIVITY_TYPES = [
  { value: 'note',              label: 'Nota',      icon: FileText,      color: 'text-amber-500 bg-amber-50 border-amber-200' },
  { value: 'whatsapp_message',  label: 'WhatsApp',  icon: MessageCircle, color: 'text-green-500 bg-green-50 border-green-200' },
  { value: 'phone_call',        label: 'Llamada',   icon: Phone,         color: 'text-orange-500 bg-orange-50 border-orange-200' },
  { value: 'email_sent',        label: 'Email',     icon: Mail,          color: 'text-blue-500 bg-blue-50 border-blue-200' },
  { value: 'meeting_scheduled', label: 'Reunión',   icon: Calendar,      color: 'text-violet-500 bg-violet-50 border-violet-200' },
] as const

type ActivityTypeValue = (typeof ACTIVITY_TYPES)[number]['value']

interface Props {
  onSubmit: (data: {
    activity_type: string
    title: string
    description?: string | null
    occurred_at?: string
  }) => Promise<void>
}

function toLocalDatetime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function AddActivityForm({ onSubmit }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [type, setType] = useState<ActivityTypeValue>('note')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [occurredAt, setOccurredAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return

    startTransition(async () => {
      try {
        await onSubmit({
          activity_type: type,
          title: title.trim(),
          description: description.trim() || null,
          occurred_at: occurredAt ? new Date(occurredAt).toISOString() : undefined,
        })
        setTitle('')
        setDescription('')
        setOccurredAt('')
        setError(null)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al guardar')
      }
    })
  }

  const placeholder =
    type === 'note' ? 'Escribe una nota...'
    : type === 'whatsapp_message' ? 'Resumen del mensaje...'
    : type === 'phone_call' ? 'Resumen de la llamada...'
    : type === 'email_sent' ? 'Asunto del email...'
    : 'Detalle de la reunión...'

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Activity type selector */}
      <div className="flex gap-1.5 flex-wrap">
        {ACTIVITY_TYPES.map((t) => {
          const Icon = t.icon
          const isActive = type === t.value
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-medium rounded-lg border transition-colors ${
                isActive ? t.color : 'text-gray-400 bg-white border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3 h-3" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Date picker */}
      <div>
        <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Fecha y hora</label>
        <input
          type="datetime-local"
          value={occurredAt || toLocalDatetime(new Date())}
          onChange={e => setOccurredAt(e.target.value)}
          className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900"
        />
      </div>

      {/* Title */}
      <input
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder={placeholder}
        className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400"
      />

      {/* Description (optional) */}
      <textarea
        value={description}
        onChange={e => setDescription(e.target.value)}
        placeholder="Detalles adicionales (opcional)..."
        rows={2}
        className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 resize-none text-gray-900 placeholder:text-gray-400"
      />

      {error && <p className="text-[10px] text-red-500">{error}</p>}

      <button
        type="submit"
        disabled={isPending || !title.trim()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-40 rounded-lg transition-colors"
      >
        <Send className="w-3 h-3" />
        {isPending ? 'Guardando...' : 'Agregar'}
      </button>
    </form>
  )
}
