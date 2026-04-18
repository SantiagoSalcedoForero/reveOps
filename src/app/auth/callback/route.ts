import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'
  const errorParam = searchParams.get('error')

  if (errorParam) return NextResponse.redirect(`${origin}/auth/error?reason=${encodeURIComponent(errorParam)}`)
  if (!code) return NextResponse.redirect(`${origin}/auth/error?reason=no_code`)

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/auth/error?reason=${encodeURIComponent(error?.message ?? 'unknown')}`)
  }

  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN ?? 'verifty.com'
  const emailDomain = data.user.email?.split('@')[1]
  if (emailDomain !== allowedDomain) {
    await supabase.auth.signOut()
    return NextResponse.redirect(`${origin}/auth/error?reason=domain_not_allowed`)
  }

  // Use admin client to bypass RLS when creating/updating profile
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // Check if profile already exists — only set name/avatar from Google on FIRST creation,
  // never overwrite existing values that the user may have customized.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existingProfile } = await (admin.from('profiles') as any)
    .select('id, full_name, avatar_url')
    .eq('id', data.user.id)
    .single()

  if (!existingProfile) {
    // First-time login: create profile using Google data
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('profiles') as any).insert({
      id: data.user.id,
      email: data.user.email!,
      full_name: data.user.user_metadata.full_name ?? data.user.email!.split('@')[0],
      avatar_url: data.user.user_metadata.avatar_url ?? null,
    })
  } else {
    // Profile exists: only update email; keep user's customized name/avatar untouched
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('profiles') as any)
      .update({ email: data.user.email! })
      .eq('id', data.user.id)
  }

  // Persist Google OAuth tokens to user_metadata so cron jobs can access them
  const providerToken = data.session?.provider_token
  const providerRefreshToken = data.session?.provider_refresh_token
  if (providerToken || providerRefreshToken) {
    const nowSec = Math.floor(Date.now() / 1000)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.auth.admin as any).updateUserById(data.user.id, {
        user_metadata: {
          ...data.user.user_metadata,
          ...(providerToken && {
            google_access_token: providerToken,
            google_token_expires_at: nowSec + 3500, // ~1h
          }),
          ...(providerRefreshToken && { google_refresh_token: providerRefreshToken }),
        },
      })
    } catch { /* ignore — tokens will refresh later */ }
  }

  return NextResponse.redirect(`${origin}${next.startsWith('/') ? next : '/dashboard'}`)
}
