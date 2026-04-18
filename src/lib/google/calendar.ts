const CALENDAR_API = 'https://www.googleapis.com/calendar/v3'

export interface CalendarEventData {
  summary: string
  description?: string
  start: { dateTime: string; timeZone?: string }
  end:   { dateTime: string; timeZone?: string }
  attendees?: { email: string }[]
  location?: string
}

export interface CreatedEvent {
  google_event_id: string
  meet_link: string | null
  html_link: string | null
}

async function gcalFetch(accessToken: string, path: string, init?: RequestInit) {
  const res = await fetch(`${CALENDAR_API}${path}`, {
    ...init,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Google Calendar API ${res.status}: ${text}`)
  }
  return res.json()
}

export async function createCalendarEvent(
  accessToken: string,
  eventData: CalendarEventData,
): Promise<CreatedEvent> {
  const body = {
    ...eventData,
    conferenceData: {
      createRequest: {
        requestId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
  }
  const json = await gcalFetch(accessToken, '/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all', {
    method: 'POST',
    body: JSON.stringify(body),
  })

  const meetEntry = json.conferenceData?.entryPoints?.find((e: any) => e.entryPointType === 'video')
  return {
    google_event_id: json.id,
    meet_link: meetEntry?.uri ?? null,
    html_link: json.htmlLink ?? null,
  }
}

export async function cancelCalendarEvent(accessToken: string, googleEventId: string) {
  await gcalFetch(accessToken, `/calendars/primary/events/${googleEventId}?sendUpdates=all`, {
    method: 'DELETE',
  })
}

export async function getCalendarEvent(accessToken: string, googleEventId: string) {
  return gcalFetch(accessToken, `/calendars/primary/events/${googleEventId}`)
}

export interface FreeBusyRequest {
  timeMin: string
  timeMax: string
  items: { id: string }[]  // calendar IDs (usually user emails)
}

export async function getFreeBusy(accessToken: string, req: FreeBusyRequest) {
  return gcalFetch(accessToken, '/freeBusy', {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

export interface AvailableSlot {
  start: string  // ISO
  end: string    // ISO
  profileIds: string[]
}

interface ProfileForSlots {
  id: string
  email: string
  scheduling_enabled: boolean
  scheduling_window_start: string  // 'HH:MM'
  scheduling_window_end: string
  scheduling_days: number[]        // 0-6
}

/**
 * Compute available slots by querying freeBusy and intersecting with each profile's
 * scheduling window. Returns up to 6 slots sorted chronologically.
 */
export async function listAvailableSlots(
  accessToken: string,
  profiles: ProfileForSlots[],
  daysAhead = 14,
  durationMin = 30,
): Promise<AvailableSlot[]> {
  const enabled = profiles.filter(p => p.scheduling_enabled && p.email)
  if (enabled.length === 0) return []

  const now = new Date()
  const timeMin = now.toISOString()
  const timeMax = new Date(now.getTime() + daysAhead * 86_400_000).toISOString()

  const fb = await getFreeBusy(accessToken, {
    timeMin, timeMax,
    items: enabled.map(p => ({ id: p.email })),
  })

  // For each profile, build a list of busy intervals
  const busyByProfile: Record<string, { start: Date; end: Date }[]> = {}
  for (const p of enabled) {
    const entries = (fb.calendars?.[p.email]?.busy ?? []) as { start: string; end: string }[]
    busyByProfile[p.id] = entries.map(e => ({ start: new Date(e.start), end: new Date(e.end) }))
  }

  const slots: AvailableSlot[] = []
  const step = durationMin * 60_000

  for (let d = 0; d < daysAhead && slots.length < 6; d++) {
    const day = new Date(now)
    day.setDate(day.getDate() + d)
    const dayOfWeek = day.getDay()

    for (const p of enabled) {
      if (!p.scheduling_days.includes(dayOfWeek)) continue

      const [wsH, wsM] = p.scheduling_window_start.split(':').map(Number)
      const [weH, weM] = p.scheduling_window_end.split(':').map(Number)
      const windowStart = new Date(day); windowStart.setHours(wsH, wsM, 0, 0)
      const windowEnd   = new Date(day); windowEnd.setHours(weH, weM, 0, 0)

      // Start from max(windowStart, now + 1h buffer)
      const earliestStart = new Date(Math.max(windowStart.getTime(), now.getTime() + 60 * 60_000))

      for (let t = earliestStart.getTime(); t + step <= windowEnd.getTime(); t += step) {
        const slotStart = new Date(t)
        const slotEnd = new Date(t + step)

        const busy = busyByProfile[p.id] ?? []
        const conflicts = busy.some(b => b.start < slotEnd && b.end > slotStart)
        if (conflicts) continue

        // Found an available slot for this profile
        const existing = slots.find(s => s.start === slotStart.toISOString())
        if (existing) existing.profileIds.push(p.id)
        else slots.push({ start: slotStart.toISOString(), end: slotEnd.toISOString(), profileIds: [p.id] })

        if (slots.length >= 6) break
      }
      if (slots.length >= 6) break
    }
  }

  return slots.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6)
}
