import { NextResponse } from 'next/server'

const BOT = process.env.NEXT_PUBLIC_BOT_API_URL ?? 'https://bot.verifty.com'

export const dynamic = 'force-dynamic'

/**
 * Proxy genérico al bot. Evita CORS.
 * Usage: POST /api/bot-proxy  body: { path: "/handoff/accept", ...rest }
 * El campo `path` se extrae y el resto se envía como body al bot.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ detail: 'Invalid JSON' }, { status: 400 })
  }

  const { path, ...payload } = body as { path: string; [k: string]: unknown }
  if (!path || typeof path !== 'string') {
    return NextResponse.json({ detail: 'path required' }, { status: 400 })
  }

  try {
    const url = `${BOT}${path}`
    console.log(`[bot-proxy] POST ${url}`)

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const text = await r.text()
    let data: unknown
    try { data = JSON.parse(text) } catch { data = { raw: text } }

    if (!r.ok) {
      console.error(`[bot-proxy] ${r.status}:`, text)
    }

    return NextResponse.json(data, { status: r.status })
  } catch (e) {
    console.error('[bot-proxy] fetch error:', e)
    return NextResponse.json(
      { detail: e instanceof Error ? e.message : 'Bot unreachable' },
      { status: 502 },
    )
  }
}
