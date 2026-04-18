'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatUSD, formatTokens } from '@/lib/bot-api'

type CostRow = {
  total_cost_usd: number | string
  total_input_tokens: number
  total_output_tokens: number
  bot_messages: number
}

export function BotCostBadge({ conversationId }: { conversationId: string }) {
  const [row, setRow] = useState<CostRow | null>(null)
  const supabase = createClient()

  useEffect(() => {
    let active = true
    async function load() {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from('bot_conversation_costs') as any)
        .select('total_cost_usd, total_input_tokens, total_output_tokens, bot_messages')
        .eq('conversation_id', conversationId)
        .maybeSingle()
      if (active && data) setRow(data as CostRow)
    }
    load()
    const interval = setInterval(load, 10_000)
    return () => { active = false; clearInterval(interval) }
  }, [conversationId, supabase])

  if (!row) return null
  const totalTokens = row.total_input_tokens + row.total_output_tokens

  return (
    <span
      className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 cursor-help"
      title={`Costo acumulado en Anthropic para esta conversación.\nIn: ${row.total_input_tokens.toLocaleString()} tokens · Out: ${row.total_output_tokens.toLocaleString()} tokens · ${row.bot_messages} msjs del bot`}
    >
      💰 {formatUSD(row.total_cost_usd)} · {formatTokens(totalTokens)} tok
    </span>
  )
}
