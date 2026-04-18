'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { X, Send } from 'lucide-react'
import { sendEmailFromCRM } from '@/lib/gmail/actions'

interface Props {
  defaultTo?: string
  defaultSubject?: string
  threadId?: string | null
  onClose: () => void
}

const inputCls = 'w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400'

export function ComposeEmailModal({ defaultTo = '', defaultSubject = '', threadId, onClose }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [to, setTo] = useState(defaultTo)
  const [subject, setSubject] = useState(defaultSubject)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function handleSend() {
    if (!to.trim() || !subject.trim() || !body.trim()) {
      setError('Completa destinatario, asunto y mensaje')
      return
    }
    setError(null)
    startTransition(async () => {
      const res = await sendEmailFromCRM({ to: to.trim(), subject: subject.trim(), body, threadId })
      if (res.error) { setError(res.error); return }
      onClose()
      router.refresh()
    })
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-900">
            {threadId ? 'Responder en el hilo' : 'Nuevo email'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>

        {error && <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">{error}</p>}

        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Para</label>
            <input value={to} onChange={e => setTo(e.target.value)}
              className={inputCls} type="email" placeholder="destinatario@empresa.com" disabled={!!threadId} />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Asunto</label>
            <input value={subject} onChange={e => setSubject(e.target.value)}
              className={inputCls} placeholder="Asunto del email" />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Mensaje</label>
            <textarea value={body} onChange={e => setBody(e.target.value)}
              className={`${inputCls} resize-none`} rows={8} placeholder="Escribe el mensaje..." />
          </div>
        </div>

        <div className="flex gap-2 pt-4">
          <button onClick={onClose}
            className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            Cancelar
          </button>
          <button onClick={handleSend} disabled={isPending}
            className="flex-1 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            {isPending ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>
  )
}
