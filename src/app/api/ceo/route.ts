import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 300

const BOT_URL = process.env.NEXT_PUBLIC_BOT_API_URL || 'https://bot.verifty.com'
const CEO_KEY = process.env.CEO_API_KEY

export async function POST(request: Request) {
  if (!CEO_KEY) return NextResponse.json({ error: 'CEO_API_KEY not configured' }, { status: 500 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (supabase.from('profiles') as any)
    .select('role')
    .eq('id', user.id)
    .single()
  if (!profile || !['admin', 'ceo'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  let body: { path: string; [key: string]: unknown }
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { path, ...payload } = body
  if (!path) return NextResponse.json({ error: 'path is required' }, { status: 400 })

  try {
    const isGet = path === 'report/latest'
    const url = `${BOT_URL}/ceo/${path}`

    const fetchOpts: RequestInit = {
      method: isGet ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CEO_KEY,
      },
    }
    if (!isGet && Object.keys(payload).length > 0) {
      fetchOpts.body = JSON.stringify(payload)
    }

    const r = await fetch(url, fetchOpts)
    const data = await r.json().catch(() => ({}))

    if (!r.ok) return NextResponse.json(data, { status: r.status })
    return NextResponse.json(data)
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error connecting to CEO Agent' }, { status: 502 })
  }
}
