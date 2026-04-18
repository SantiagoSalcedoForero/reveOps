import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Get a valid Google OAuth access token for a profile.
 * Reads from auth.users.identities via admin client (service role).
 * Refreshes using refresh_token if expired.
 */
export async function getGoogleTokenForProfile(profileId: string): Promise<string | null> {
  let admin: ReturnType<typeof createAdminClient>
  try { admin = createAdminClient() } catch { return null }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: userRes } = await (admin.auth.admin as any).getUserById(profileId)
  if (!userRes?.user) return null

  const identities = userRes.user.identities ?? []
  const google = identities.find((i: any) => i.provider === 'google')
  if (!google) return null

  // Supabase stores tokens in user.session data, but we can use the refresh approach
  // Access tokens expire — try refresh if we have a refresh_token in metadata
  const metadata = (userRes.user.user_metadata ?? {}) as any
  const identityData = (google.identity_data ?? {}) as any

  // Check for stored tokens (in user_metadata by convention, or identities)
  const accessToken = metadata.google_access_token || identityData.google_access_token
  const refreshToken = metadata.google_refresh_token || identityData.google_refresh_token
  const expiresAt = metadata.google_token_expires_at || identityData.google_token_expires_at

  const now = Math.floor(Date.now() / 1000)
  if (accessToken && expiresAt && expiresAt > now + 60) {
    return accessToken as string
  }

  // Try refresh
  if (refreshToken) {
    const clientId = process.env.GOOGLE_CLIENT_ID
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET
    if (!clientId || !clientSecret) return accessToken ?? null

    try {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      })
      if (!res.ok) return accessToken ?? null
      const json = await res.json()
      const newToken = json.access_token as string
      const newExpiresAt = now + (json.expires_in as number)

      // Persist back to user_metadata
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.auth.admin as any).updateUserById(profileId, {
        user_metadata: {
          ...metadata,
          google_access_token: newToken,
          google_token_expires_at: newExpiresAt,
        },
      })

      return newToken
    } catch {
      return accessToken ?? null
    }
  }

  return accessToken ?? null
}

/**
 * Get the Google token for the currently-signed-in user.
 *
 * Strategy:
 * 1. Try session.provider_token (fresh login on this browser)
 * 2. Fallback to user_metadata.google_access_token (persisted from any previous login)
 * 3. If expired, use refresh_token to get a new one
 *
 * This way, each user logged in anywhere can get their own token as long as they
 * have done at least one Google login (which persists the refresh_token to user_metadata).
 */
export async function getCurrentUserGoogleToken(): Promise<string | null> {
  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (session?.provider_token) return session.provider_token

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // Fallback: get token from user_metadata via admin (uses refresh if expired)
  return getGoogleTokenForProfile(user.id)
}
