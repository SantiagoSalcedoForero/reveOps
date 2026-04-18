import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getGoogleTokenForProfile } from '@/lib/google/tokens'

export const maxDuration = 60

interface GCalEvent {
  id: string
  summary?: string
  description?: string
  start?: { dateTime?: string }
  end?: { dateTime?: string }
  attendees?: { email: string; responseStatus?: string }[]
  organizer?: { email?: string; self?: boolean }
  created?: string
  hangoutLink?: string
}

/**
 * Detect demo bookings from Google Calendar:
 * For each team member with scheduling_enabled, query their calendar for upcoming events.
 * If an event has an attendee email matching a lead (created via 'agendar-demo' form)
 * that doesn't yet have demo_scheduled_at → mark it as scheduled + create activity.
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

  // Profiles that have Google connected (we'll check their calendars)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profiles } = await (admin.from('profiles') as any)
    .select('id, email, scheduling_enabled')
    .eq('scheduling_enabled', true)

  // Candidatos: TODOS los leads y contactos con email (no solo agendar-demo)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: leads } = await (admin.from('leads') as any)
    .select('id, email, first_name, last_name, assigned_to, company_name')
    .not('email', 'is', null)
    .is('deleted_at', null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: contacts } = await (admin.from('contacts') as any)
    .select('id, email, first_name, last_name, assigned_to, company_id')
    .not('email', 'is', null)
    .is('deleted_at', null)

  const leadsByEmail: Record<string, any> = {}
  const contactsByEmail: Record<string, any> = {}
  for (const l of (leads ?? [])) {
    if (l.email) leadsByEmail[l.email.toLowerCase()] = l
  }
  for (const co of (contacts ?? [])) {
    if (co.email) contactsByEmail[co.email.toLowerCase()] = co
  }
  if (Object.keys(leadsByEmail).length === 0 && Object.keys(contactsByEmail).length === 0) {
    return NextResponse.json({ checked: 0, matched: 0, note: 'no candidates' })
  }

  let matched = 0
  const results: any[] = []

  // Query each team member's calendar
  for (const p of ((profiles ?? []) as any[])) {
    const token = await getGoogleTokenForProfile(p.id)
    if (!token) continue

    const timeMin = new Date(Date.now() - 86_400_000).toISOString()
    const timeMax = new Date(Date.now() + 60 * 86_400_000).toISOString()

    try {
      const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events')
      url.searchParams.set('timeMin', timeMin)
      url.searchParams.set('timeMax', timeMax)
      url.searchParams.set('singleEvents', 'true')
      url.searchParams.set('orderBy', 'startTime')
      url.searchParams.set('maxResults', '100')

      const res = await fetch(url.toString(), {
        headers: { 'Authorization': `Bearer ${token}` },
      })
      if (!res.ok) continue
      const json = await res.json()
      const events = (json.items ?? []) as GCalEvent[]

      for (const ev of events) {
        if (!ev.attendees || !ev.id) continue

        // ¿Ya existe este evento en calendar_events?
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: existing } = await (admin.from('calendar_events') as any)
          .select('id').eq('google_event_id', ev.id).maybeSingle()
        if (existing) continue

        for (const att of ev.attendees) {
          const emailLc = att.email?.toLowerCase()
          if (!emailLc) continue
          const lead = leadsByEmail[emailLc]
          const contact = lead ? null : contactsByEmail[emailLc]
          if (!lead && !contact) continue

          const startTime = ev.start?.dateTime ?? ev.created ?? new Date().toISOString()

          if (lead) {
            // Marcar demo agendada (por retro-compat)
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (admin.from('leads') as any)
              .update({ demo_scheduled_at: startTime })
              .eq('id', lead.id)
          }

          // Activity
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (admin.from('activities') as any).insert({
            activity_type: 'meeting_scheduled',
            lead_id: lead?.id ?? null,
            contact_id: contact?.id ?? null,
            title: `Cita agendada: ${ev.summary ?? 'Sin título'}`,
            description: `Inicio: ${new Date(startTime).toLocaleString('es-CO')}`,
            is_bot_activity: false,
            occurred_at: new Date().toISOString(),
            metadata: {
              google_event_id: ev.id,
              meet_link: ev.hangoutLink ?? null,
              start_time: startTime,
              organizer_email: ev.organizer?.email ?? null,
            },
          })

          // calendar_events
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (admin.from('calendar_events') as any).insert({
            google_event_id: ev.id,
            organizer_id: p.id,
            attendee_ids: [p.id],
            lead_id: lead?.id ?? null,
            contact_id: contact?.id ?? null,
            title: ev.summary ?? 'Cita',
            description: ev.description ?? null,
            start_time: startTime,
            end_time: ev.end?.dateTime ?? startTime,
            meet_link: ev.hangoutLink ?? null,
            status: 'scheduled',
            scheduled_by_bot: false,
          })

          matched++
          results.push({
            lead_id: lead?.id ?? null,
            contact_id: contact?.id ?? null,
            email: emailLc,
            event_id: ev.id,
          })
          break  // next event
        }
      }
    } catch (e) {
      console.error(`Cal error for ${p.email}:`, e)
    }
  }

  return NextResponse.json({ matched, results })
}

export async function POST(r: Request) { return GET(r) }
