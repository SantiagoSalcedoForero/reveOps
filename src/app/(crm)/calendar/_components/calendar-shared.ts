export interface EventRow {
  id: string
  title: string
  description: string | null
  start_time: string
  end_time: string
  meet_link: string | null
  status: string
  lead_id: string | null
  contact_id: string | null
  deal_id: string | null
  organizer: { full_name: string; avatar_url: string | null } | null
  lead:    { id: string; first_name: string; last_name: string | null } | null
  contact: { id: string; first_name: string; last_name: string | null } | null
  deal:    { id: string; name: string } | null
}

export interface TaskRow {
  id: string
  title: string
  description: string | null
  due_date: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  task_type: string | null
  related_lead:    { id: string; first_name: string; last_name: string | null } | null
  related_contact: { id: string; first_name: string; last_name: string | null } | null
  related_company: { id: string; name: string } | null
  related_deal:    { id: string; name: string } | null
}

export function bogotaDayKey(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    timeZone: 'America/Bogota',
  }).format(date)
}

export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

export function isOverdueTask(due: string): boolean {
  return new Date(due).getTime() < Date.now()
}

export function dateInLocalKey(d: Date): string {
  // d is local — produce YYYY-MM-DD without timezone manipulation
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
