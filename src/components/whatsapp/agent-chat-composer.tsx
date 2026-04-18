'use client'

import { useState } from 'react'
import { sendAgentMessage } from '@/lib/bot-api'
import { Send } from 'lucide-react'

export function AgentChatComposer({
  conversationId, profileId,
}: {
  conversationId: string
  profileId: string
}) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault()
    const msg = text.trim()
    if (!msg || sending) return
    setSending(true); setError(null)
    try {
      await sendAgentMessage(conversationId, profileId, msg)
      setText('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSend}
      className="flex items-end gap-2 px-3 py-2 border-t border-gray-200 bg-white">
      <textarea
        rows={2}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
        placeholder="Escribe al lead (Enter para enviar · Shift+Enter para nueva línea)"
        className="flex-1 resize-none border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400"
        disabled={sending}
      />
      <button type="submit" disabled={sending || !text.trim()}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50">
        <Send className="w-3 h-3" />
        {sending ? 'Enviando...' : 'Enviar'}
      </button>
      {error && <span className="text-[10px] text-red-500 self-center">{error}</span>}
    </form>
  )
}
