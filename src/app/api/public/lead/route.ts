import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { calculateLeadScore, NUMERO_TRABAJADORES, NIVEL_RIESGO_ARL, NUMERO_CONTRATISTAS } from '@/lib/leads/lead-scoring'
import type { NumeroTrabajadores, NivelRiesgoARL, NumeroContratistas } from '@/lib/leads/lead-scoring'

export const maxDuration = 30

interface LeadPayload {
  // Required
  first_name: string
  email: string

  // Optional contact
  last_name?: string
  phone?: string

  // Company
  company_name?: string
  job_title?: string
  industry?: string
  sector?: string
  city?: string

  // Scoring inputs
  numero_trabajadores?: string
  nivel_riesgo_arl?: string
  has_contractors?: boolean
  numero_contratistas?: string

  // Qualification
  professional_role?: string
  main_need?: string

  // Attribution
  source?: string                // legacy channel hint
  source_form?: string           // 'agendar-demo' | 'cta-software-sst' | etc
  source_url?: string            // URL where the form was filled
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string

  // Enhanced tracking (auto-detected on the website)
  detected_source?: string       // 'google_organic', 'chatgpt', 'linkedin', etc
  referrer?: string | null
  first_page_url?: string
  conversion_page_url?: string
  session_id?: string

  // Legal consent (logged for GDPR / Ley 1581 audit trail)
  consent?: {
    accepted_privacy_policy: boolean
    accepted_data_processing: boolean
    accepted_marketing?: boolean
    consent_version?: string
    consent_text_hash?: string
    page_url?: string
  }
}

function isValidEmail(s: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) }

async function checkApiKey(client: any, apiKey: string): Promise<boolean> {
  if (!apiKey) return false
  const hash = createHash('sha256').update(apiKey).digest('hex')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (client.from('api_keys') as any)
    .select('id, scopes, is_active')
    .eq('key_hash', hash)
    .single()

  if (!data || !data.is_active) return false
  if (!(data.scopes as string[]).includes('leads:create')) return false

  // Update last used
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (client.from('api_keys') as any)
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id)

  return true
}

function computeScoring(payload: LeadPayload) {
  const nt = payload.numero_trabajadores
  const nr = payload.nivel_riesgo_arl
  if (!nt || !nr) return null
  if (!(NUMERO_TRABAJADORES as readonly string[]).includes(nt)) return null
  if (!(NIVEL_RIESGO_ARL as readonly string[]).includes(nr)) return null

  const nc = payload.numero_contratistas
  const validNc = nc && (NUMERO_CONTRATISTAS as readonly string[]).includes(nc)
    ? (nc as NumeroContratistas) : null

  const result = calculateLeadScore({
    numeroTrabajadores: nt as NumeroTrabajadores,
    nivelRiesgoArl: nr as NivelRiesgoARL,
    tieneContratistas: payload.has_contractors ?? false,
    numeroContratistas: validNc,
  })

  return {
    score: result.score,
    lead_classification: result.classification,
    score_breakdown: result.breakdown,
    score_calculated_at: new Date().toISOString(),
  }
}

export async function POST(request: Request) {
  // Check API key
  const apiKey = request.headers.get('x-api-key') ?? ''
  let admin: ReturnType<typeof createAdminClient>
  try { admin = createAdminClient() } catch {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const isValid = await checkApiKey(admin, apiKey)
  if (!isValid) return NextResponse.json({ error: 'Invalid API key' }, { status: 401 })

  // Parse and validate payload
  let payload: LeadPayload
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (!payload.first_name?.trim()) {
    return NextResponse.json({ error: 'first_name is required' }, { status: 400 })
  }
  if (!payload.email?.trim() || !isValidEmail(payload.email)) {
    return NextResponse.json({ error: 'valid email is required' }, { status: 400 })
  }

  // Build lead row
  const scoring = computeScoring(payload)
  const insertRow: Record<string, unknown> = {
    first_name:           payload.first_name.trim(),
    last_name:            payload.last_name?.trim() ?? null,
    email:                payload.email.trim().toLowerCase(),
    phone:                payload.phone?.trim() ?? null,
    company_name:         payload.company_name?.trim() ?? null,
    job_title:            payload.job_title?.trim() ?? null,
    industry:             payload.industry ?? null,
    sector:               payload.sector ?? null,
    city:                 payload.city?.trim() ?? null,
    numero_trabajadores:  payload.numero_trabajadores ?? null,
    nivel_riesgo_arl:     payload.nivel_riesgo_arl ?? null,
    has_contractors:      payload.has_contractors ?? false,
    numero_contratistas:  payload.numero_contratistas ?? null,
    professional_role:    payload.professional_role ?? null,
    main_need:            payload.main_need?.trim() ?? null,
    source:               payload.source ?? 'direct',
    utm_source:           payload.utm_source ?? null,
    utm_medium:           payload.utm_medium ?? null,
    utm_campaign:         payload.utm_campaign ?? null,
    utm_content:          payload.utm_content ?? null,
    detected_source:      payload.detected_source ?? null,
    referrer:             payload.referrer ?? null,
    first_page_url:       payload.first_page_url ?? null,
    conversion_page_url:  payload.conversion_page_url ?? payload.source_url ?? null,
    session_id:           payload.session_id ?? null,
    status:               'lead',
    created_via:          'website_form',
    created_via_form:     payload.source_form ?? null,
    created_via_url:      payload.source_url ?? payload.conversion_page_url ?? null,
    ...scoring,
  }

  // Dedupe: si ya existe un lead con ese email (no borrado), no crear otro.
  // Actualizamos solo campos faltantes (no pisar datos existentes) + registramos
  // actividad de "volvió a interactuar" y consent nuevo.
  const normalizedEmail = payload.email.trim().toLowerCase()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing } = await (admin.from('leads') as any)
    .select('id, first_name, phone, company_name, numero_trabajadores, nivel_riesgo_arl, sector, industry')
    .ilike('email', normalizedEmail)
    .is('deleted_at', null)
    .maybeSingle()

  let leadId: string
  let duplicated = false
  let scoreOut: number | null = scoring?.score ?? null
  let classOut: string | null = scoring?.lead_classification ?? null

  if (existing) {
    duplicated = true
    leadId = existing.id
    // Rellenar solo los nulls — no sobreescribir datos ya capturados
    const patch: Record<string, unknown> = {}
    for (const k of ['first_name','phone','company_name','numero_trabajadores','nivel_riesgo_arl','sector','industry','city','professional_role','main_need'] as const) {
      if (!existing[k as keyof typeof existing] && insertRow[k]) patch[k] = insertRow[k]
    }
    if (Object.keys(patch).length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('leads') as any).update(patch).eq('id', leadId)
    }

    // Actividad de re-interacción con el formulario
    const formLabel = payload.source_form ?? 'formulario web'
    const urlPart = payload.source_url ? ` desde ${payload.source_url}` : ''
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('activities') as any).insert({
      activity_type: 'note',
      lead_id: leadId,
      title: `Volvió a enviar ${formLabel}${urlPart}`,
      description: payload.main_need ? `Necesidad: ${payload.main_need}` : null,
      is_bot_activity: false,
      occurred_at: new Date().toISOString(),
    })
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: lead, error } = await (admin.from('leads') as any)
      .insert(insertRow)
      .select('id')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    leadId = lead.id

    const formLabel = payload.source_form ?? 'formulario web'
    const urlPart = payload.source_url ? ` desde ${payload.source_url}` : ''
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('activities') as any).insert({
      activity_type: 'note',
      lead_id: leadId,
      title: `Lead creado vía ${formLabel}${urlPart}`,
      description: payload.main_need ? `Necesidad: ${payload.main_need}` : null,
      is_bot_activity: false,
      occurred_at: new Date().toISOString(),
    })
  }

  // Save consent record (legal evidence — GDPR / Ley 1581 audit trail)
  if (payload.consent?.accepted_privacy_policy) {
    const ipHeader = request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? null
    const ip = ipHeader?.split(',')[0]?.trim() ?? null
    const userAgent = request.headers.get('user-agent') ?? null

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('consent_records') as any).insert({
      email:                    normalizedEmail,
      lead_id:                  leadId,
      consent_version:          payload.consent.consent_version ?? '1.0',
      consent_text_hash:        payload.consent.consent_text_hash ?? '',
      accepted_privacy_policy:  true,
      accepted_data_processing: payload.consent.accepted_data_processing ?? true,
      accepted_marketing:       payload.consent.accepted_marketing ?? false,
      ip_address:               ip,
      user_agent:               userAgent,
      page_url:                 payload.consent.page_url ?? payload.conversion_page_url ?? null,
      source:                   'website_form',
    })
  }

  return NextResponse.json({
    id: leadId,
    duplicated,
    score: scoreOut,
    classification: classOut,
  })
}
