import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ProfileForm } from './_components/profile-form'
import { GoogleIntegrations } from './_components/google-integrations'

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const googleConnected = !!user.user_metadata?.google_refresh_token

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profileRaw } = await (supabase.from('profiles') as any)
    .select('id, full_name, email, avatar_url, role, scheduling_enabled, scheduling_window_start, scheduling_window_end, scheduling_days, created_at')
    .eq('id', user.id)
    .single()

  const profile = profileRaw as {
    id: string
    full_name: string | null
    email: string | null
    avatar_url: string | null
    role: string | null
    scheduling_enabled: boolean | null
    scheduling_window_start: string | null
    scheduling_window_end: string | null
    scheduling_days: number[] | null
    created_at: string
  } | null

  return (
    <div className="p-5 lg:p-7 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Mi perfil</h1>
        <p className="text-xs text-gray-500 mt-0.5">{user.email}</p>
      </div>
      <ProfileForm profile={profile} authEmail={user.email ?? ''} />
      <div className="mt-4">
        <GoogleIntegrations googleConnected={googleConnected} />
      </div>
    </div>
  )
}
