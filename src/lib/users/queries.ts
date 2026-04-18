import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export interface AssignableProfile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
}

/**
 * Fetch all profiles for "assign to" dropdowns.
 * Tries admin client first (bypasses RLS), falls back to regular client,
 * and always guarantees the current user is in the list.
 */
export async function getAssignableProfiles(): Promise<AssignableProfile[]> {
  // Try admin client (bypasses RLS – needs SUPABASE_SERVICE_ROLE_KEY)
  try {
    const admin = createAdminClient()
    const { data, error } = await (admin.from('profiles') as any)
      .select('id, full_name, email, avatar_url')
      .order('full_name')
    if (!error && data && data.length > 0) return data as AssignableProfile[]
  } catch { /* service role key not set */ }

  // Fall back to session client
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data } = await (supabase.from('profiles') as any)
    .select('id, full_name, email, avatar_url')
    .order('full_name')

  if (data && data.length > 0) return data as AssignableProfile[]

  // Last resort: return at least the current user from auth
  if (user) {
    return [{
      id: user.id,
      full_name: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? null,
      email: user.email ?? null,
      avatar_url: user.user_metadata?.avatar_url ?? null,
    }]
  }

  return []
}
