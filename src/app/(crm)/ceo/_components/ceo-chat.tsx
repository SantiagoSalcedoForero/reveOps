'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2 } from 'lucide-react'
import Markdown from 'react-markdown'

type Message = {
  id: string
  role: 'user' | 'assistant'
  content: string
  agents?: string[]
  timestamp: Date
}

const SUGGESTIONS = [
  '¿Cómo va el pipeline?',
  '¿Cuántos leads hay esta semana?',
  '¿Cuánto cuesta el bot?',
  'Dame la tasa de conversión del Q',
  '¿De dónde vienen los leads?',
  'Resumen financiero del mes',
]

export function CEOChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return
    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: text.trim(), timestamp: new Date() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/ceo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'chat', message: text.trim() }),
      })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || `Error ${res.status}`)

      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.response || 'Sin respuesta',
        agents: data.agents_used,
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, assistantMsg])
    } catch (e) {
      setMessages(prev => [...prev, {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: `Error: ${e instanceof Error ? e.message : 'No se pudo conectar con el CEO Agent'}`,
        timestamp: new Date(),
      }])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center mb-4">
              <Bot className="w-8 h-8 text-violet-500" />
            </div>
            <p className="text-sm font-semibold text-gray-900 mb-1">CEO Agent</p>
            <p className="text-xs text-gray-500 mb-5 max-w-sm">
              Pregunta sobre métricas del negocio. El agente consulta datos en tiempo real de leads, pipeline, costos y más.
            </p>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTIONS.map(s => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="px-3 py-1.5 text-xs text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-violet-50 hover:border-violet-200 hover:text-violet-700 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(m => (
          <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && (
              <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-violet-600" />
              </div>
            )}
            <div className={`max-w-[80%] ${m.role === 'user' ? 'order-first' : ''}`}>
              <div className={`rounded-2xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'bg-violet-600 text-white ml-auto'
                  : 'bg-white border border-gray-200 text-gray-900'
              }`}>
                {m.role === 'assistant' ? (
                  <div className="prose prose-sm prose-gray max-w-none [&>p]:mb-2 [&>ul]:mb-2 [&>ol]:mb-2 [&>h1]:text-base [&>h2]:text-sm [&>h3]:text-sm [&>p]:text-sm">
                    <Markdown>{m.content}</Markdown>
                  </div>
                ) : (
                  <p>{m.content}</p>
                )}
              </div>
              {m.agents && m.agents.length > 0 && (
                <div className="flex gap-1 mt-1 ml-1">
                  {m.agents.map(a => (
                    <span key={a} className="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-600 font-medium">
                      {a}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[9px] text-gray-400 mt-0.5 ml-1">
                {m.timestamp.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            {m.role === 'user' && (
              <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-4 h-4 text-gray-500" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-violet-600" />
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3 flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-violet-500 animate-spin" />
              <span className="text-xs text-gray-500">Consultando agentes...</span>
            </div>
          </div>
        )}
      </div>

      <div className="px-5 py-3 border-t border-gray-100 bg-white">
        <form onSubmit={e => { e.preventDefault(); sendMessage(input) }} className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pregunta al CEO Agent..."
            rows={1}
            disabled={loading}
            className="flex-1 resize-none text-sm px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
