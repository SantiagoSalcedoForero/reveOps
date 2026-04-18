import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const maxDuration = 30

/**
 * Creates auto-follow-up tasks for leads that filled the 'agendar-demo' form
 * but didn't schedule a demo within 1 hour.
 *
 * Only runs once per lead (lead.demo_followup_task_created flag prevents duplicates).
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  const expected = `Bearer ${process.env.CRON_SECRET}`
  if (!process.env.CRON_SECRET || authHeader !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let admin: ReturnType<typeof createAdminClient>
  try { admin = createAdminClient() } catch {
    return NextResponse.json({ error: 'Admin client unavailable' }, { status: 500 })
  }

  // Candidates:
  // - filled agendar-demo at least 1h ago
  // - no demo scheduled yet
  // - no follow-up task auto-generated yet
  // - not deleted
  const oneHourAgo  = new Date(Date.now() - 60 * 60_000).toISOString()
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: leads } = await (admin.from('leads') as any)
    .select('id, email, first_name, last_name, phone, assigned_to, created_at, lead_classification')
    .eq('created_via_form', 'agendar-demo')
    .is('demo_scheduled_at', null)
    .eq('demo_followup_task_created', false)
    .is('deleted_at', null)
    .lte('created_at', oneHourAgo)
    .gte('created_at', sevenDaysAgo)
    .limit(50)

  if (!leads || leads.length === 0) {
    return NextResponse.json({ created: 0 })
  }

  // Find a default assignee if lead.assigned_to is null: an admin
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: admins } = await (admin.from('profiles') as any)
    .select('id').eq('role', 'admin').limit(1)
  const defaultAssigneeId = admins?.[0]?.id ?? null

  let created = 0
  for (const l of (leads as any[])) {
    const fullName = [l.first_name, l.last_name].filter(Boolean).join(' ') || l.email || 'Lead'
    const assignedTo = l.assigned_to ?? defaultAssigneeId
    if (!assignedTo) continue

    const priority = (l.lead_classification === 'VIP' || l.lead_classification === 'CALIFICADO')
      ? 'urgent' : 'high'

    // Due: 24h from now
    const due = new Date(Date.now() + 24 * 60 * 60_000).toISOString()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('tasks') as any).insert({
      title:               `Llamar a ${fullName} — no agendó demo`,
      description:         `Diligenció el formulario agendar-demo pero no reservó horario en el calendario. ${l.phone ? 'Teléfono: ' + l.phone : ''}`.trim(),
      due_date:            due,
      priority,
      status:              'pending',
      task_type:           'call',
      related_lead_id:     l.id,
      assigned_to:         assignedTo,
      created_by:          assignedTo,
      auto_generated:      true,
    })

    // Mark lead so we don't duplicate
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('leads') as any)
      .update({ demo_followup_task_created: true })
      .eq('id', l.id)

    created++
  }

  return NextResponse.json({ created, checked: leads.length })
}

export async function POST(r: Request) { return GET(r) }
