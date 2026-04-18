import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncEmailsForProfile } from '@/lib/gmail/sync'
import { getGoogleTokenForProfile } from '@/lib/google/tokens'

export const maxDuration = 60  // allow up to 60s for the cron

/**
 * Cron endpoint — syncs Gmail for all profiles with Google connected.
 * Protected by CRON_SECRET to prevent external triggering.
 */
export async function GET(request: Request) {
  // Vercel cron sends Authorization: Bearer <CRON_SECRET>
  const authHeader = request.headers.get('authorization')
  const expected = `Bearer ${process.env.CRON_SECRET}`
  if (!process.env.CRON_SECRET || authHeader !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let admin: ReturnType<typeof createAdminClient>
  try { admin = createAdminClient() } catch {
    return NextResponse.json({ error: 'Admin client unavailable' }, { status: 500 })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profiles } = await (admin.from('profiles') as any)
    .select('id, email')
    .not('email', 'is', null)

  const results: { profileId: string; email: string; synced: number; error: string | null }[] = []

  for (const p of (profiles ?? []) as any[]) {
    const token = await getGoogleTokenForProfile(p.id)
    if (!token) {
      results.push({ profileId: p.id, email: p.email, synced: 0, error: 'no-token' })
      continue
    }
    const r = await syncEmailsForProfile(p.id, token, p.email)
    results.push({ profileId: p.id, email: p.email, synced: r.synced, error: r.error })
  }

  const totalSynced = results.reduce((s, r) => s + r.synced, 0)
  return NextResponse.json({ totalSynced, results })
}

// Allow POST too (for manual testing)
export async function POST(request: Request) {
  return GET(request)
}
