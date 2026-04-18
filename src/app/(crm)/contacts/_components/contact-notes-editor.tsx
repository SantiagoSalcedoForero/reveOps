'use client'

import { useEffect, useRef, useState } from 'react'
import { updateContactNotes } from '@/lib/contacts/actions'

interface Props {
  contactId: string
  initialNotes: string | null
}

export function ContactNotesEditor({ contactId, initialNotes }: Props) {
  const [value, setValue]   = useState(initialNotes ?? '')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const isFirst = useRef(true)

  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return }
    clearTimeout(debounceRef.current)
    setStatus('saving')
    debounceRef.current = setTimeout(async () => {
      await updateContactNotes(contactId, value)
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 2000)
    }, 1000)
    return () => clearTimeout(debounceRef.current)
  }, [value]) // eslint-disable-line

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Notas</span>
        {status === 'saving' && <span className="text-[10px] text-gray-400">Guardando...</span>}
        {status === 'saved'  && <span className="text-[10px] text-violet-500">Guardado</span>}
      </div>
      <textarea
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder="Escribe notas sobre este contacto..."
        rows={5}
        className="w-full text-xs text-gray-900 placeholder:text-gray-400 border border-gray-200 rounded-lg px-3 py-2.5 outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-100 resize-none leading-relaxed"
      />
    </div>
  )
}
