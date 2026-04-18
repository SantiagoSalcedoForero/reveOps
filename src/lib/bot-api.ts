/**
 * Cliente del bot de WhatsApp (https://bot.verifty.com).
 *
 * - Los métodos `admin*` DEBEN llamarse desde servidor (Server Components,
 *   Server Actions o Route Handlers). El token admin no se expone al cliente.
 * - Los métodos `handoff*` pueden llamarse desde cliente o servidor.
 */

const BOT_URL = process.env.NEXT_PUBLIC_BOT_API_URL || 'https://bot.verifty.com'
const ADMIN_TOKEN = process.env.BOT_ADMIN_API_TOKEN // server-only

// ────────────────────────── Tipos ──────────────────────────

export type BotUsageSummary = {
  total_conversations: number
  qualified_conversations: number
  meetings_scheduled: number
  total_messages: number
  total_cost_usd: number | string
  total_input_tokens: number
  total_output_tokens: number
  total_cache_read: number
  total_cache_write: number
}

export type BotUsageDaily = {
  day: string
  conversations: number
  inbound_messages: number
  outbound_messages: number
  total_input_tokens: number
  total_output_tokens: number
  total_cache_read: number
  total_cache_write: number
  total_cost_usd: number | string
}

export type ConversationCost = {
  conversation_id: string
  wa_phone_number: string
  wa_contact_name: string | null
  lead_id: string | null
  status: string
  final_score: number | null
  qualified: boolean | null
  meeting_scheduled: boolean | null
  started_at: string
  updated_at: string
  message_count: number
  user_messages: number
  bot_messages: number
  total_input_tokens: number
  total_output_tokens: number
  total_cache_read_tokens: number
  total_cache_write_tokens: number
  total_cost_usd: number | string
  avg_latency_ms_bot: number | string
}

// ────────────────────────── Helpers ──────────────────────────

function requireAdminToken() {
  if (!ADMIN_TOKEN) {
    throw new Error('BOT_ADMIN_API_TOKEN no está configurado en .env.local')
  }
}

async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Bot API ${res.status}: ${body}`)
  }
  return res.json() as Promise<T>
}

// ────────────────────────── Admin (server-only) ──────────────────────────

export async function getBotSummary(): Promise<BotUsageSummary> {
  requireAdminToken()
  return fetchJson<BotUsageSummary>(`${BOT_URL}/admin/stats/summary`, {
    headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    cache: 'no-store',
  })
}

export async function getBotDaily(days = 30): Promise<BotUsageDaily[]> {
  requireAdminToken()
  return fetchJson<BotUsageDaily[]>(`${BOT_URL}/admin/stats/daily?days=${days}`, {
    headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    cache: 'no-store',
  })
}

export async function getConversationStats(
  conversationId: string,
): Promise<ConversationCost> {
  requireAdminToken()
  return fetchJson<ConversationCost>(
    `${BOT_URL}/admin/stats/conversation/${conversationId}`,
    {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      cache: 'no-store',
    },
  )
}

// ────────────────────────── Handoff (cliente o servidor) ──────────────────────────

export async function takeConversation(
  conversationId: string,
  agentProfileId: string,
): Promise<{ status: string }> {
  return fetchJson(`${BOT_URL}/handoff/accept`, {
    method: 'POST',
    body: JSON.stringify({ conversation_id: conversationId, agent_profile_id: agentProfileId }),
  })
}

export async function sendAgentMessage(
  conversationId: string,
  agentProfileId: string,
  message: string,
): Promise<{ status: string }> {
  return fetchJson(`${BOT_URL}/handoff/message`, {
    method: 'POST',
    body: JSON.stringify({
      conversation_id: conversationId,
      agent_profile_id: agentProfileId,
      message,
    }),
  })
}

// ────────────────────────── Utilidades UI ──────────────────────────

export function formatUSD(value: number | string): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  if (!isFinite(n)) return '$0.00'
  if (n < 0.01) return `$${n.toFixed(4)}`
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 })
}

export function formatTokens(n: number): string {
  if (n < 1000) return n.toString()
  if (n < 1_000_000) return `${(n / 1000).toFixed(1)}K`
  return `${(n / 1_000_000).toFixed(2)}M`
}
