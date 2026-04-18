'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { LeadStatus } from './types'
import {
  calculateLeadScore,
  NUMERO_TRABAJADORES,
  NIVEL_RIESGO_ARL,
  NUMERO_CONTRATISTAS,
  type NumeroTrabajadores,
  type NivelRiesgoARL,
  type NumeroContratistas,
} from './lead-scoring'

function computeScoringFields(data: {
  numero_trabajadores?: string | null
  nivel_riesgo_arl?: string | null
  has_contractors?: boolean
  numero_contratistas?: string | null
}): Record<string, unknown> | null {
  const nt = data.numero_trabajadores
  const nr = data.nivel_riesgo_arl
  if (!nt || !nr) return null
  if (!(NUMERO_TRABAJADORES as readonly string[]).includes(nt)) return null
  if (!(NIVEL_RIESGO_ARL as readonly string[]).includes(nr)) return null

  const nc = data.numero_contratistas
  const validNc = nc && (NUMERO_CONTRATISTAS as readonly string[]).includes(nc)
    ? (nc as NumeroContratistas)
    : null

  const result = calculateLeadScore({
    numeroTrabajadores: nt as NumeroTrabajadores,
    nivelRiesgoArl: nr as NivelRiesgoARL,
    tieneContratistas: data.has_contractors ?? false,
    numeroContratistas: validNc,
  })

  return {
    score: result.score,
    lead_classification: result.classification,
    score_breakdown: result.breakdown,
    score_calculated_at: new Date().toISOString(),
  }
}

export async function createLead(data: {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  company_name?: string | null
  job_title?: string | null
  industry?: string | null
  employee_count?: string | null
  has_contractors?: boolean
  numero_trabajadores?: string | null
  nivel_riesgo_arl?: string | null
  numero_contratistas?: string | null
  source?: string | null
  notes?: string | null
  assigned_to?: string | null
  created_at?: string | null
}): Promise<{ id: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // notes is not a column in leads table — save separately as activity
  const { notes, created_at, ...leadData } = data
  const manualCreatedAt = created_at && !Number.isNaN(Date.parse(created_at)) ? new Date(created_at).toISOString() : null

  // Calculate scoring if inputs are present
  const scoring = computeScoringFields(leadData)

  // Use admin client to bypass RLS
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let client: any
  try { client = createAdminClient() } catch { client = supabase }

  // Check for existing lead or contact by email or phone
  if (leadData.email || leadData.phone) {
    const filters = []
    if (leadData.email) filters.push(`email.ilike.${leadData.email}`)
    if (leadData.phone) {
      const normalizedPhone = leadData.phone.replace(/[^0-9+]/g, '')
      if (normalizedPhone.length >= 10) filters.push(`phone.ilike.%${normalizedPhone.slice(-10)}%`)
    }
    // Check leads (any status including converted)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existingLead } = await (client.from('leads') as any)
      .select('id, first_name, last_name, email, status')
      .or(filters.join(','))
      .is('deleted_at', null)
      .limit(1)
    if (existingLead?.[0]) {
      const name = [existingLead[0].first_name, existingLead[0].last_name].filter(Boolean).join(' ')
      if (existingLead[0].status === 'converted') {
        throw new Error(`Esta persona ya es un contacto (convertido desde lead): ${name}`)
      }
      throw new Error(`Ya existe un lead con ese email o teléfono: ${name} (${existingLead[0].email ?? ''})`)
    }
    // Check contacts
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existingContact } = await (client.from('contacts') as any)
      .select('id, first_name, last_name, email')
      .or(filters.join(','))
      .is('deleted_at', null)
      .limit(1)
    if (existingContact?.[0]) {
      const name = [existingContact[0].first_name, existingContact[0].last_name].filter(Boolean).join(' ')
      throw new Error(`Ya existe como contacto: ${name} (${existingContact[0].email ?? ''})`)
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lead, error } = await (client.from('leads') as any)
    .insert({
      ...leadData,
      status: 'lead',
      created_via: 'manual',
      created_by_user_id: user.id,
      ...scoring,
      ...(manualCreatedAt ? { created_at: manualCreatedAt } : {}),
    })
    .select('id')
    .single()

  if (error) {
    console.error('createLead insert error:', error.code, error.message, error.details)
    throw new Error(error.message)
  }

  // Get user's name for the activity
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (client.from('profiles') as any)
    .select('full_name').eq('id', user.id).single()
  const creatorName = profile?.full_name ?? user.email ?? 'Usuario'

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (client.from('activities') as any).insert({
    activity_type: 'note',
    lead_id: lead.id,
    title: `Lead creado manualmente por ${creatorName}`,
    description: notes || null,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath('/leads')
  return { id: lead.id }
}

export async function updateLead(leadId: string, data: Partial<{
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  company_name: string | null
  job_title: string | null
  industry: string | null
  employee_count: string | null
  has_contractors: boolean | null
  numero_trabajadores: string | null
  nivel_riesgo_arl: string | null
  numero_contratistas: string | null
  source: string | null
  assigned_to: string | null
  created_at: string | null
}>): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // Recalculate scoring if any scoring input changed
  const hasScoringInput = 'numero_trabajadores' in data ||
    'nivel_riesgo_arl' in data ||
    'has_contractors' in data ||
    'numero_contratistas' in data

  let scoring: Record<string, unknown> | null = null
  if (hasScoringInput) {
    // Fetch current lead to merge with new data
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: current } = await (supabase.from('leads') as any)
      .select('numero_trabajadores, nivel_riesgo_arl, has_contractors, numero_contratistas')
      .eq('id', leadId)
      .single()

    if (current) {
      const merged = { ...current, ...data }
      scoring = computeScoringFields(merged)
    }
  }

  // Normalizar created_at si viene
  const payload: Record<string, unknown> = { ...data }
  if ('created_at' in data) {
    const v = data.created_at
    payload.created_at = v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('leads') as any)
    .update({ ...payload, ...scoring, updated_at: new Date().toISOString() })
    .eq('id', leadId)

  if (error) throw new Error(error.message)
  revalidatePath(`/leads/${leadId}`)
  revalidatePath('/leads')
}

export async function addLeadActivity(leadId: string, data: {
  activity_type: string
  title: string
  description?: string | null
  occurred_at?: string
}): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('activities') as any).insert({
    activity_type: data.activity_type,
    lead_id: leadId,
    title: data.title,
    description: data.description || null,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: data.occurred_at || new Date().toISOString(),
  })

  if (error) throw new Error(error.message)
  revalidatePath(`/leads/${leadId}`)
}

export async function updateLeadStatus(leadId: string, status: LeadStatus) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('leads') as any)
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', leadId)

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('activities') as any).insert({
    activity_type: 'stage_changed',
    lead_id: leadId,
    title: `Estado actualizado a ${status}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath(`/leads/${leadId}`)
  revalidatePath('/leads')
}

export async function convertLeadToContact(leadId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lead, error: leadErr } = await (supabase.from('leads') as any)
    .select('*')
    .eq('id', leadId)
    .single()

  if (leadErr || !lead) throw new Error('Lead no encontrado')
  if (lead.status === 'converted') throw new Error('El lead ya fue convertido')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: contactErr } = await (supabase.from('contacts') as any).insert({
    lead_id: leadId,
    first_name: lead.first_name ?? 'Sin nombre',
    last_name: lead.last_name ?? null,
    email: lead.email ?? null,
    phone: lead.phone ?? null,
    job_title: lead.job_title ?? null,
    company_id: lead.company_id ?? null,
    assigned_to: lead.assigned_to ?? null,
    created_by: user.id,
    score: lead.score ?? null,
    lead_classification: lead.lead_classification ?? null,
  })

  if (contactErr) throw new Error(contactErr.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('leads') as any)
    .update({
      status: 'converted',
      converted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', leadId)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('activities') as any).insert({
    activity_type: 'lead_converted',
    lead_id: leadId,
    title: 'Lead convertido a contacto',
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath(`/leads/${leadId}`)
  revalidatePath('/leads')
  revalidatePath('/contacts')
}
