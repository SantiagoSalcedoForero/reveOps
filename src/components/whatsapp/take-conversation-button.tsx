'use client'

import { useState } from 'react'
import { takeConversation } from '@/lib/bot-api'
import { MessageCircle } from 'lucide-react'

export function TakeConversationButton({
  conversationId, profileId,
}: {
  conversationId: string
  profileId: string
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setLoading(true); setError(null)
    try {
      await takeConversation(conversationId, profileId)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-end">
      <button onClick={handleClick} disabled={loading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50">
        <MessageCircle className="w-3 h-3" />
        {loading ? 'Tomando...' : 'Tomar conversación'}
      </button>
      {error && <span className="text-[10px] text-red-500 mt-1">{error}</span>}
    </div>
  )
}
