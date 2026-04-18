'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { formatUSD } from '@/lib/bot-api'

type Row = {
  conversation_id: string
  lead_id: string | null
  wa_phone_number: string
  wa_contact_name: string | null
  status: string
  final_score: number | null
  total_cost_usd: number | string
  message_count: number
  started_at: string
}

export function TopConversationsTable() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    let active = true
    async function load() {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from('bot_conversation_costs') as any)
        .select('conversation_id, lead_id, wa_phone_number, wa_contact_name, status, final_score, total_cost_usd, message_count, started_at')
        .order('total_cost_usd', { ascending: false })
        .limit(20)
      if (active && data) {
        setRows(data as Row[])
        setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [supabase])

  if (loading) return <div className="text-xs text-gray-400">Cargando…</div>

  if (rows.length === 0) {
    return <div className="text-xs text-gray-400 py-4">Todavía no hay conversaciones con costo registrado.</div>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-[10px] uppercase text-gray-400 border-b border-gray-100">
          <tr>
            <th className="text-left py-2 px-2 font-semibold">Contacto</th>
            <th className="text-left py-2 px-2 font-semibold">Teléfono</th>
            <th className="text-left py-2 px-2 font-semibold">Estado</th>
            <th className="text-right py-2 px-2 font-semibold">Score</th>
            <th className="text-right py-2 px-2 font-semibold">Msjs</th>
            <th className="text-right py-2 px-2 font-semibold">Costo</th>
            <th className="text-right py-2 px-2 font-semibold">Inicio</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.conversation_id} className="border-b border-gray-50 hover:bg-gray-50/50">
              <td className="py-2 px-2 font-medium">
                {r.lead_id ? (
                  <Link href={`/leads/${r.lead_id}`} className="text-violet-600 hover:underline">
                    {r.wa_contact_name || '—'}
                  </Link>
                ) : (r.wa_contact_name || '—')}
              </td>
              <td className="py-2 px-2 text-gray-500">+{r.wa_phone_number}</td>
              <td className="py-2 px-2">
                <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-gray-600">{r.status}</span>
              </td>
              <td className="py-2 px-2 text-right text-gray-600">{r.final_score ?? '—'}/15</td>
              <td className="py-2 px-2 text-right text-gray-600">{r.message_count}</td>
              <td className="py-2 px-2 text-right font-mono text-gray-800">{formatUSD(r.total_cost_usd)}</td>
              <td className="py-2 px-2 text-right text-[10px] text-gray-400">
                {new Date(r.started_at).toLocaleDateString('es-CO')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
