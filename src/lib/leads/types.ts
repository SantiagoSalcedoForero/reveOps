export type LeadStatus = 'visitor' | 'lead' | 'qualified' | 'converted' | 'client' | 'lost'
export type LeadSource = 'seo' | 'seo_descarga' | 'google_ads' | 'referral' | 'whatsapp_bot' | 'direct' | 'social'

export interface LeadRow {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  company_name: string | null
  job_title: string | null
  status: LeadStatus
  score: number
  source: LeadSource | null
  avatar_url: string | null
  created_at: string
  assigned_to: string | null
  company_id: string | null
  assignee: { id: string; full_name: string; avatar_url: string | null } | null
  company: { id: string; name: string } | null
}

export const STATUS_LABELS: Record<LeadStatus, string> = {
  visitor:   'Visitante',
  lead:      'Lead',
  qualified: 'Calificado',
  converted: 'Contacto',
  client:    'Cliente',
  lost:      'Perdido',
}

export const SOURCE_LABELS: Record<LeadSource, string> = {
  seo:          'SEO',
  seo_descarga: 'SEO Descarga',
  google_ads:   'Google Ads',
  referral:     'Referido',
  whatsapp_bot: 'WhatsApp Bot',
  direct:       'Directo',
  social:       'Social',
}

export const STATUS_STYLES: Record<LeadStatus, string> = {
  visitor:   'bg-zinc-100 text-zinc-600',
  lead:      'bg-blue-50 text-blue-600',
  qualified: 'bg-violet-50 text-violet-600',
  converted: 'bg-emerald-50 text-emerald-600',
  client:    'bg-green-50 text-green-600',
  lost:      'bg-red-50 text-red-500',
}

export const SOURCE_STYLES: Record<LeadSource, string> = {
  seo:          'bg-teal-50 text-teal-600',
  seo_descarga: 'bg-cyan-50 text-cyan-600',
  google_ads:   'bg-blue-50 text-blue-600',
  referral:     'bg-amber-50 text-amber-600',
  whatsapp_bot: 'bg-green-50 text-green-600',
  direct:       'bg-zinc-100 text-zinc-600',
  social:       'bg-pink-50 text-pink-600',
}

// Allowed transitions: a status can only move forward, not backward
// converted/client/lost cannot go back to visitor or lead
export const ALLOWED_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  visitor:   ['lead', 'lost'],
  lead:      ['qualified', 'lost'],
  qualified: ['converted', 'lost'],
  converted: ['client', 'lost'],
  client:    [],
  lost:      [],
}
