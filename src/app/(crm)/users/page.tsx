import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { UsersList } from './_components/users-list'

export default async function UsersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profiles } = await (supabase.from('profiles') as any)
    .select('id, full_name, email, avatar_url, role, scheduling_enabled, created_at')
    .order('created_at', { ascending: true })

  // Get auth users list (admin only — falls back gracefully)
  let authUsers: { id: string; email: string; last_sign_in_at: string | null; created_at: string }[] = []
  try {
    const admin = createAdminClient()
    const { data } = await admin.auth.admin.listUsers({ perPage: 200 })
    authUsers = (data?.users ?? []).map(u => ({
      id: u.id,
      email: u.email ?? '',
      last_sign_in_at: u.last_sign_in_at ?? null,
      created_at: u.created_at,
    }))
  } catch { /* service role key not set — degrade gracefully */ }

  // Check if current user is admin
  const currentProfile = (profiles ?? []).find((p: any) => p.id === user.id)
  const isAdmin = currentProfile?.role === 'admin'

  return (
    <div className="p-5 lg:p-7 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Usuarios</h1>
        <p className="text-xs text-gray-500 mt-0.5">Miembros del equipo en el CRM</p>
      </div>
      <UsersList
        profiles={(profiles ?? []) as any[]}
        authUsers={authUsers}
        currentUserId={user.id}
        isAdmin={isAdmin}
      />
    </div>
  )
}
