import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { syncEmailsForProfile } from '@/lib/gmail/sync'
import { getCurrentUserGoogleToken } from '@/lib/google/tokens'

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const token = await getCurrentUserGoogleToken()
  if (!token) return NextResponse.json({ error: 'Google no conectado' }, { status: 400 })

  const result = await syncEmailsForProfile(user.id, token, user.email ?? '')
  if (result.error) return NextResponse.json({ error: result.error }, { status: 500 })

  return NextResponse.json({ synced: result.synced })
}
