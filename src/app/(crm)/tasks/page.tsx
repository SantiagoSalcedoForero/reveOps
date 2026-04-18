import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { TasksView } from './_components/tasks-view'

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const filter = (params.filter ?? 'mine') as 'mine' | 'all' | 'overdue' | 'today' | 'completed'

  const client: any = (() => { try { return createAdminClient() } catch { return supabase } })()

  let query = (client.from('tasks') as any)
    .select(`
      *,
      related_lead:leads!related_lead_id(id, first_name, last_name),
      related_contact:contacts!related_contact_id(id, first_name, last_name),
      related_company:companies!related_company_id(id, name),
      related_deal:deals!related_deal_id(id, name),
      assignee:profiles!assigned_to(id, full_name)
    `)
    .is('deleted_at', null)

  if (filter === 'mine') {
    // Tareas donde soy dueño O colaborador invitado
    query = query
      .or(`assigned_to.eq.${user.id},collaborator_ids.cs.{${user.id}}`)
      .neq('status', 'completed')
  } else if (filter === 'overdue') {
    query = query.lt('due_date', new Date().toISOString()).neq('status', 'completed').neq('status', 'cancelled')
  } else if (filter === 'today') {
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999)
    query = query.gte('due_date', todayStart.toISOString()).lte('due_date', todayEnd.toISOString())
  } else if (filter === 'completed') {
    query = query.eq('status', 'completed')
  }

  const { data: tasks } = await query
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(200)

  // Profiles for the create modal
  const { data: profiles } = await (client.from('profiles') as any)
    .select('id, full_name')
    .order('full_name')

  return (
    <div className="p-5 lg:p-7 max-w-5xl mx-auto">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Tareas</h1>
        <p className="text-xs text-gray-500 mt-0.5">Recordatorios y seguimientos</p>
      </div>
      <TasksView
        tasks={(tasks ?? []) as any}
        profiles={(profiles ?? []) as any}
        currentUserId={user.id}
        currentFilter={filter}
      />
    </div>
  )
}
