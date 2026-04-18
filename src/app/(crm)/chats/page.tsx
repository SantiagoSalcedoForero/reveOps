import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { InboxLayout } from './_components/inbox-layout'

export default async function ChatsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: conversations } = await (admin.from('agent_inbox') as any)
    .select('*')
    .order('last_message_at', { ascending: false, nullsFirst: false })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (admin.from('profiles') as any)
    .select('id, full_name, email')
    .eq('id', user.id)
    .single()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: allProfiles } = await (admin.from('profiles') as any)
    .select('id, full_name, email, scheduling_enabled')
    .not('full_name', 'is', null)
    .order('full_name')

  return (
    <div className="h-full">
      <InboxLayout
        conversations={(conversations ?? []) as any[]}
        currentProfile={{ id: user.id, fullName: profile?.full_name ?? user.email ?? '', email: profile?.email ?? '' }}
        profiles={(allProfiles ?? []) as any[]}
      />
    </div>
  )
}
