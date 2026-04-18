'use server'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'

export async function signInWithGoogle(redirectTo?: string) {
  const supabase = await createClient()

  // Build callback URL using the actual request origin, not a fixed env var.
  // This way:
  //   - Local dev → http://localhost:3000/auth/callback
  //   - Preview   → https://verifty-crm-xxx.vercel.app/auth/callback
  //   - Prod      → https://crm.verifty.com/auth/callback
  const h = await headers()
  const host = h.get('host') ?? 'localhost:3000'
  const protocol = host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https'
  const origin = `${protocol}://${host}`

  const callbackUrl = new URL('/auth/callback', origin)
  if (redirectTo) callbackUrl.searchParams.set('next', redirectTo)

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: callbackUrl.toString(),
      scopes: [
        'email',
        'profile',
        'https://www.googleapis.com/auth/gmail.modify',
        // 'calendar' (full) is required for freeBusy.query — 'calendar.events' alone is insufficient
        'https://www.googleapis.com/auth/calendar',
      ].join(' '),
      queryParams: {
        prompt: 'consent',
        access_type: 'offline',
        hd: process.env.ALLOWED_EMAIL_DOMAIN ?? 'verifty.com',
      },
    },
  })
  if (error) redirect(`/auth/error?reason=${encodeURIComponent(error.message)}`)
  redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
