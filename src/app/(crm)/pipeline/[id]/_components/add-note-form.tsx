'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addNote } from '@/lib/pipeline/actions'
import { Send } from 'lucide-react'

export function AddNoteForm({ dealId }: { dealId: string }) {
  const router = useRouter()
  const [content, setContent] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!content.trim()) return
    startTransition(async () => {
      try {
        await addNote(dealId, content.trim())
        setContent('')
        setError(null)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error')
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 mb-2">
      <textarea
        ref={ref}
        value={content}
        onChange={e => setContent(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e) } }}
        placeholder="Agrega una nota..."
        rows={2}
        className="flex-1 text-xs px-2.5 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 resize-none text-gray-900 placeholder:text-gray-400"
      />
      <div className="flex flex-col gap-1">
        <button type="submit" disabled={isPending || !content.trim()}
          className="p-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white rounded-lg transition-colors">
          <Send className="w-3.5 h-3.5" />
        </button>
        {error && <span className="text-[9px] text-red-500">{error}</span>}
      </div>
    </form>
  )
}
