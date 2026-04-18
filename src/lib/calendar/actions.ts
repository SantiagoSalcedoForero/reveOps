'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createCalendarEvent, cancelCalendarEvent, listAvailableSlots, type AvailableSlot } from '@/lib/google/calendar'
import { getCurrentUserGoogleToken, getGoogleTokenForProfile } from '@/lib/google/tokens'

async function admin() {
  try { return createAdminClient() } catch { return await createClient() }
}

export async function getAvailableSlots(input: {
  profileIds: string[]
  daysAhead?: number
  durationMin?: number
}): Promise<{ slots: AvailableSlot[]; error: string | null }> {
  const token = await getCurrentUserGoogleToken()
  if (!token) return { slots: [], error: 'Google no está conectado. Ve a Configuración y reconecta.' }

  const a: any = await admin()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profiles } = await (a.from('profiles') as any)
    .select('id, email, scheduling_enabled, scheduling_window_start, scheduling_window_end, scheduling_days')
    .in('id', input.profileIds)

  try {
    const slots = await listAvailableSlots(token, (profiles ?? []) as any, input.daysAhead ?? 14, input.durationMin ?? 30)
    return { slots, error: null }
  } catch (e) {
    return { slots: [], error: e instanceof Error ? e.message : 'Error consultando disponibilidad' }
  }
}

export async function scheduleMeeting(data: {
  title: string
  description?: string | null
  startTime: string   // ISO
  endTime: string     // ISO
  attendeeProfileIds: string[]
  leadId?: string | null
  contactId?: string | null
  dealId?: string | null
  externalEmail?: string | null  // lead/contact email
}): Promise<{ id: string; meetLink: string | null; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { id: '', meetLink: null, error: 'No autenticado' }

  const token = await getCurrentUserGoogleToken()
  if (!token) return { id: '', meetLink: null, error: 'Google no conectado' }

  const a: any = await admin()

  // Get attendee emails
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: attendeeProfiles } = await (a.from('profiles') as any)
    .select('id, email')
    .in('id', data.attendeeProfileIds)

  const attendees = [
    ...((attendeeProfiles ?? []) as any[]).map(p => ({ email: p.email })),
    ...(data.externalEmail ? [{ email: data.externalEmail }] : []),
  ]

  try {
    const gEvent = await createCalendarEvent(token, {
      summary: data.title,
      description: data.description ?? '',
      start: { dateTime: data.startTime, timeZone: 'America/Bogota' },
      end:   { dateTime: data.endTime,   timeZone: 'America/Bogota' },
      attendees,
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: inserted, error: insertErr } = await (a.from('calendar_events') as any)
      .insert({
        google_event_id: gEvent.google_event_id,
        organizer_id: user.id,
        attendee_ids: data.attendeeProfileIds,
        lead_id: data.leadId ?? null,
        contact_id: data.contactId ?? null,
        deal_id: data.dealId ?? null,
        title: data.title,
        description: data.description ?? null,
        start_time: data.startTime,
        end_time: data.endTime,
        meet_link: gEvent.meet_link,
        status: 'scheduled',
        scheduled_by_bot: false,
      })
      .select('id')
      .single()

    if (insertErr) return { id: '', meetLink: null, error: insertErr.message }

    // Activity
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (a.from('activities') as any).insert({
      activity_type: 'meeting_scheduled',
      lead_id: data.leadId ?? null,
      contact_id: data.contactId ?? null,
      deal_id: data.dealId ?? null,
      title: `Reunión agendada: ${data.title}`,
      description: `Inicio: ${new Date(data.startTime).toLocaleString('es-CO')}`,
      performed_by: user.id,
      is_bot_activity: false,
      occurred_at: new Date().toISOString(),
    })

    revalidatePath('/calendar')
    if (data.leadId)    revalidatePath(`/leads/${data.leadId}`)
    if (data.contactId) revalidatePath(`/contacts/${data.contactId}`)
    if (data.dealId)    revalidatePath(`/pipeline/${data.dealId}`)

    return { id: inserted.id, meetLink: gEvent.meet_link, error: null }
  } catch (e) {
    return { id: '', meetLink: null, error: e instanceof Error ? e.message : 'Error al agendar' }
  }
}

export async function completeMeeting(eventId: string, outcomeNotes: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }
  const a: any = await admin()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: evt, error } = await (a.from('calendar_events') as any)
    .update({ status: 'completed', outcome: 'completed', outcome_notes: outcomeNotes, updated_at: new Date().toISOString() })
    .eq('id', eventId)
    .select('lead_id, contact_id, deal_id, title')
    .single()

  if (error) return { error: error.message }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (a.from('activities') as any).insert({
    activity_type: 'meeting_completed',
    lead_id: evt.lead_id ?? null,
    contact_id: evt.contact_id ?? null,
    deal_id: evt.deal_id ?? null,
    title: `Reunión completada: ${evt.title}`,
    description: outcomeNotes || null,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath('/calendar')
  return { error: null }
}

export async function noShowMeeting(eventId: string, reason: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }
  const a: any = await admin()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: evt, error } = await (a.from('calendar_events') as any)
    .update({ status: 'no_show', outcome: 'no_show', outcome_notes: reason, updated_at: new Date().toISOString() })
    .eq('id', eventId)
    .select('lead_id, contact_id, deal_id, title')
    .single()

  if (error) return { error: error.message }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (a.from('activities') as any).insert({
    activity_type: 'meeting_no_show',
    lead_id: evt.lead_id ?? null,
    contact_id: evt.contact_id ?? null,
    deal_id: evt.deal_id ?? null,
    title: `No se presentó: ${evt.title}`,
    description: reason || null,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath('/calendar')
  return { error: null }
}

export async function cancelMeeting(eventId: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const token = await getCurrentUserGoogleToken()
  const a: any = await admin()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: evt } = await (a.from('calendar_events') as any)
    .select('google_event_id, lead_id, contact_id, deal_id, title')
    .eq('id', eventId)
    .single()

  if (!evt) return { error: 'Evento no encontrado' }

  if (token && evt.google_event_id) {
    try { await cancelCalendarEvent(token, evt.google_event_id) } catch { /* ignore */ }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (a.from('calendar_events') as any)
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', eventId)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (a.from('activities') as any).insert({
    activity_type: 'meeting_cancelled',
    lead_id: evt.lead_id ?? null,
    contact_id: evt.contact_id ?? null,
    deal_id: evt.deal_id ?? null,
    title: `Reunión cancelada: ${evt.title}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath('/calendar')
  return { error: null }
}
