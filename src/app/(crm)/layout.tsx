import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import Sidebar from '@/components/layout/sidebar'

export const dynamic = 'force-dynamic'

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profileRaw } = await supabase
    .from('profiles')
    .select('full_name, email, avatar_url')
    .eq('id', user.id)
    .single()

  const profile = profileRaw as { full_name: string | null; email: string | null; avatar_url: string | null } | null

  const sidebarUser = {
    full_name: profile?.full_name ?? user.email?.split('@')[0] ?? 'Usuario',
    email: profile?.email ?? user.email ?? '',
    avatar_url: profile?.avatar_url ?? null,
  }

  // Contador de tareas pendientes del usuario actual (para badge del sidebar)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }
  // Badge: tareas pendientes donde soy dueño o colaborador
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count: pendingTasks } = await (admin.from('tasks') as any)
    .select('id', { count: 'exact', head: true })
    .or(`assigned_to.eq.${user.id},collaborator_ids.cs.{${user.id}}`)
    .eq('status', 'pending')
    .is('deleted_at', null)

  // Chats en espera: escalados al humano pero aún no aceptados ni cerrados
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count: waitingChats } = await (admin.from('agent_inbox') as any)
    .select('conversation_id', { count: 'exact', head: true })
    .not('escalated_at', 'is', null)
    .is('agent_accepted_at', null)
    .is('closed_at', null)
    .is('lost_at', null)

  return (
    <div className="flex h-screen bg-zinc-50 overflow-hidden">
      <Sidebar user={sidebarUser} pendingTasks={pendingTasks ?? 0} waitingChats={waitingChats ?? 0} />
      <main className="flex-1 overflow-y-auto focus:outline-none">
        {children}
      </main>
    </div>
  )
}
