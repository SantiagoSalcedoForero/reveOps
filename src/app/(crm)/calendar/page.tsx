import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CalendarViews } from './_components/calendar-views'
import { ScheduleMeetingButton } from './_components/schedule-meeting-button'

export const dynamic = 'force-dynamic'

export default async function CalendarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const client: any = (() => { try { return createAdminClient() } catch { return supabase } })()

  // Use Bogota date for "today" to avoid UTC date mismatch
  const bogotaNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }))
  const start = new Date(bogotaNow.getTime() - 7 * 86_400_000)
  const end   = new Date(bogotaNow.getTime() + 100 * 86_400_000)

  // All team calendar events (small team, everyone sees everything)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: eventsRaw } = await (client.from('calendar_events') as any)
    .select(`
      id, title, description, start_time, end_time, meet_link, status,
      organizer_id, attendee_ids, lead_id, contact_id, deal_id,
      organizer:profiles!organizer_id(id, full_name, avatar_url),
      lead:leads!lead_id(id, first_name, last_name),
      contact:contacts!contact_id(id, first_name, last_name),
      deal:deals!deal_id(id, name)
    `)
    .gte('start_time', start.toISOString())
    .lte('start_time', end.toISOString())
    .neq('status', 'cancelled')
    .order('start_time')

  const events = (eventsRaw ?? []) as any[]

  // Tasks assigned to me with a due_date in the window (only pending/in_progress)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: tasksRaw } = await (client.from('tasks') as any)
    .select(`
      id, title, description, due_date, priority, status, task_type,
      related_lead_id, related_contact_id, related_company_id, related_deal_id,
      related_lead:leads!related_lead_id(id, first_name, last_name),
      related_contact:contacts!related_contact_id(id, first_name, last_name),
      related_company:companies!related_company_id(id, name),
      related_deal:deals!related_deal_id(id, name)
    `)
    .is('deleted_at', null)
    .eq('assigned_to', user.id)
    .in('status', ['pending', 'in_progress'])
    .not('due_date', 'is', null)
    .gte('due_date', start.toISOString())
    .lte('due_date', end.toISOString())
    .order('due_date')

  const tasks = (tasksRaw ?? []) as any[]

  // Profiles, leads, contacts for the meeting scheduler
  const [profilesRes, leadsRes, contactsRes] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client.from('profiles') as any)
      .select('id, full_name, email, scheduling_enabled')
      .order('full_name'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client.from('leads') as any)
      .select('id, first_name, last_name, email, company_name')
      .is('deleted_at', null)
      .neq('status', 'converted')
      .order('created_at', { ascending: false })
      .limit(200),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client.from('contacts') as any)
      .select('id, first_name, last_name, email')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(200),
  ])

  const leadOptions = ((leadsRes.data ?? []) as any[]).map(l => ({
    id: l.id,
    name: [l.first_name, l.last_name].filter(Boolean).join(' ') || l.email || l.company_name || 'Lead',
    email: l.email,
  }))
  const contactOptions = ((contactsRes.data ?? []) as any[]).map(c => ({
    id: c.id,
    name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Contacto',
    email: c.email,
  }))

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Mi calendario</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {events.length} reuniones · {tasks.length} tareas con vencimiento
          </p>
        </div>
        <div className="ml-auto">
          <ScheduleMeetingButton
            profiles={(profilesRes.data ?? []) as any}
            leads={leadOptions}
            contacts={contactOptions}
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto p-5">
        <CalendarViews events={events} tasks={tasks} />
      </div>
    </div>
  )
}
