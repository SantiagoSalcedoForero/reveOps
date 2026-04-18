'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getExchangeRate, convertCurrency } from '@/lib/exchange-rate'

import type { DealStage } from './types'

export async function moveToStage(
  dealId: string,
  newStage: DealStage,
  lostReasonId?: string | null,
  lostNotes?: string | null,
  lostToCompetitorId?: string | null,
  competitorPrice?: number | null,
  subscriptionStartDate?: string | null,
  lostAt?: string | null,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // Use admin client to bypass RLS (triggers write to deal_stage_history)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // Validar: no se puede saltar "Elegido proveedor" (excepto a "Perdido")
  if (newStage !== 'lost') {
    const { ACTIVE_STAGES } = await import('@/lib/pipeline/types')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: deal } = await (admin.from('deals') as any).select('stage').eq('id', dealId).single()
    if (deal) {
      const currentIdx = ACTIVE_STAGES.indexOf(deal.stage as DealStage)
      const targetIdx = ACTIVE_STAGES.indexOf(newStage)
      if (targetIdx > currentIdx + 1) {
        throw new Error('No se puede saltar etapas. Avanza una a la vez.')
      }
    }
  }

  const now = new Date().toISOString()
  const update: Record<string, unknown> = {
    stage: newStage,
    stage_entered_at: now,
    updated_at: now,
  }
  if (newStage === 'paid')  update.actual_close_date = now
  if (newStage === 'lost')  {
    const lostIso = lostAt && !Number.isNaN(Date.parse(lostAt)) ? new Date(lostAt).toISOString() : now
    update.lost_at = lostIso
    update.stage_entered_at = lostIso
    update.lost_notes = lostNotes ?? null
    if (lostToCompetitorId) update.lost_to_competitor_id = lostToCompetitorId
    if (competitorPrice) update.competitor_price = competitorPrice
  }
  if (lostReasonId)         update.lost_reason_id = lostReasonId

  // When deal is won or lost, save exchange rate and both currency values
  if (newStage === 'paid' || newStage === 'lost') {
    const rate = await getExchangeRate()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: deal } = await (admin.from('deals') as any)
      .select('current_value_cop, currency')
      .eq('id', dealId)
      .single()
    if (deal) {
      const dealCurrency = (deal.currency as string) || 'COP'
      const valueCop = deal.current_value_cop ?? 0
      const { cop, usd } = dealCurrency === 'USD'
        ? convertCurrency(valueCop, 'USD', rate)
        : convertCurrency(valueCop, 'COP', rate)
      update.closed_value_cop = cop
      update.closed_value_usd = usd
      update.exchange_rate_at_close = rate
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin.from('deals') as any)
    .update(update)
    .eq('id', dealId)

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('activities') as any).insert({
    activity_type: 'stage_changed',
    deal_id: dealId,
    title: `Etapa cambiada a ${newStage}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: now,
  })

  // ==========================================================================
  // Al marcar como PAGADO, si el trato es de suscripción → activar la
  // suscripción en la empresa y crear tarea de renovación para el dueño.
  // ==========================================================================
  if (newStage === 'paid') {
    const { SUBSCRIPTION_PERIOD_MONTHS } = await import('@/lib/pipeline/types')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: full } = await (admin.from('deals') as any)
      .select('id, name, deal_type, subscription_period, subscription_start_date, company_id, assigned_to, created_by, lead_id')
      .eq('id', dealId).single()

    // Marcar contactos de la empresa como clientes + lead vinculado → status 'client'
    if (full?.company_id) {
      const todayStr = new Date().toISOString().slice(0, 10)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('contacts') as any)
        .update({ is_client: true, client_since: todayStr })
        .eq('company_id', full.company_id)
        .is('deleted_at', null)
    }
    if (full?.lead_id) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('leads') as any)
        .update({ status: 'client' })
        .eq('id', full.lead_id)
    }

    if (full && full.deal_type === 'subscription' && full.subscription_period) {
      const startStr = subscriptionStartDate || full.subscription_start_date || now.slice(0, 10)
      const months = SUBSCRIPTION_PERIOD_MONTHS[full.subscription_period as keyof typeof SUBSCRIPTION_PERIOD_MONTHS]
      const end = new Date(startStr + 'T12:00:00')
      end.setMonth(end.getMonth() + months)
      const endStr = end.toISOString().slice(0, 10)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('deals') as any)
        .update({ subscription_start_date: startStr, subscription_end_date: endStr })
        .eq('id', dealId)

      if (full.company_id) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (admin.from('companies') as any)
          .update({
            subscription_period: full.subscription_period,
            subscription_start_date: startStr,
            subscription_end_date: endStr,
            subscription_deal_id: dealId,
          })
          .eq('id', full.company_id)
      }

      // Tarea de renovación: asignada al dueño del trato + Manuela y Santiago
      // siempre como colaboradores (regla de negocio para renovaciones).
      const owner = full.assigned_to ?? full.created_by ?? user.id
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: renewalProfiles } = await (admin.from('profiles') as any)
        .select('id, email')
        .in('email', ['manuela@verifty.com', 'santiago@verifty.com'])
      const renewalIds = ((renewalProfiles ?? []) as Array<{ id: string }>).map(p => p.id)
      const collaborators = renewalIds.filter(id => id !== owner)

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('tasks') as any).insert({
        title: `Renovación suscripción — ${full.name}`,
        description: `Contactar al cliente antes del vencimiento (${endStr}) para renovar la suscripción.`,
        due_date: end.toISOString(),
        priority: 'high',
        status: 'pending',
        task_type: 'call',
        related_deal_id: dealId,
        related_company_id: full.company_id,
        assigned_to: owner,
        collaborator_ids: collaborators,
        created_by: user.id,
        auto_generated: true,
      })
    }
  }

  revalidatePath('/pipeline')
  revalidatePath(`/pipeline/${dealId}`)
  revalidatePath('/tasks')
}

export async function createDeal(data: {
  name: string
  company_id: string
  primary_contact_id?: string | null
  lead_id?: string | null
  expected_close_date?: string | null
  notes?: string | null
  currency?: 'COP' | 'USD'
  deal_type?: 'subscription' | 'implementation' | 'consulting' | 'other'
  subscription_period?: 'quarterly' | 'semiannual' | 'annual' | 'biannual' | 'triennial' | null
  subscription_start_date?: string | null
  // First quotation (required)
  quotation_file_base64: string
  quotation_file_name: string
  quotation_file_mime: string
  quotation_file_size?: number | null
  quotation_amount_cop: number
  quotation_amount_usd?: number | null
  quotation_currency?: 'COP' | 'USD'
  quotation_notes?: string | null
  quotation_date?: string | null
  quotation_seats?: number | null
  // Items de la cotización (opcional). Si se pasa, el total se usa.
  quotation_items?: Array<{
    name: string
    item_type: 'subscription_saas' | 'addon_monthly' | 'setup' | 'implementation' | 'customization' | 'other'
    amount: number
    currency: 'COP' | 'USD'
    subscription_period?: 'quarterly' | 'semiannual' | 'annual' | 'biannual' | 'triennial' | null
    notes?: string | null
  }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // Use admin client to bypass RLS for storage and DB writes
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // Deal creation date = quotation date (first quotation sent)
  const dealDate = data.quotation_date
    ? new Date(data.quotation_date + 'T12:00:00').toISOString()
    : new Date().toISOString()

  // Upload quotation file to storage
  const safeName = data.quotation_file_name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `quotations/new_${Date.now()}_${safeName}`
  const bytes = Uint8Array.from(atob(data.quotation_file_base64), c => c.charCodeAt(0))
  const { error: uploadErr } = await admin.storage
    .from('documents')
    .upload(filePath, bytes, { contentType: data.quotation_file_mime, upsert: false })
  if (uploadErr) throw new Error(uploadErr.message)
  const { data: { publicUrl } } = admin.storage.from('documents').getPublicUrl(filePath)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: deal, error: dealErr } = await (admin.from('deals') as any)
    .insert({
      name: data.name,
      company_id: data.company_id,
      primary_contact_id: data.primary_contact_id ?? null,
      lead_id: data.lead_id ?? null,
      assigned_to: user.id,
      stage: 'quotation',
      stage_entered_at: dealDate,
      expected_close_date: data.expected_close_date ?? null,
      current_value_cop: data.quotation_amount_cop,
      currency: data.currency ?? 'COP',
      notes: data.notes ?? null,
      deal_type: data.deal_type ?? 'other',
      subscription_period: data.deal_type === 'subscription' ? (data.subscription_period ?? null) : null,
      subscription_start_date: data.deal_type === 'subscription' ? (data.subscription_start_date ?? null) : null,
      created_by: user.id,
      created_at: dealDate,
    })
    .select('id')
    .single()

  if (dealErr) throw new Error(dealErr.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: newQuotation } = await (admin.from('quotations') as any).insert({
    deal_id: deal.id,
    version_number: 1,
    amount_cop: data.quotation_amount_cop,
    amount_usd: data.quotation_amount_usd ?? null,
    currency: data.quotation_currency ?? 'COP',
    file_url: publicUrl,
    file_name: data.quotation_file_name,
    file_size_bytes: data.quotation_file_size ?? null,
    notes: data.quotation_notes ?? null,
    is_accepted: false,
    uploaded_by: user.id,
    created_at: dealDate,
    seats: data.quotation_seats ?? null,
  }).select('id').single()

  // Insertar items de la cotización si se pasaron
  if (data.quotation_items && data.quotation_items.length > 0) {
    const rows = data.quotation_items.map(it => ({
      quotation_id: newQuotation?.id,
      deal_id: deal.id,
      name: it.name,
      item_type: it.item_type,
      amount_cop: it.currency === 'COP' ? it.amount : 0,
      amount_usd: it.currency === 'USD' ? it.amount : null,
      currency: it.currency,
      subscription_period: it.item_type === 'subscription_saas' ? (it.subscription_period ?? null) : null,
      notes: it.notes ?? null,
    }))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('quotation_items') as any).insert(rows)

    // Derivar subscription_period del item recurrente principal si no viene explícito
    const recurring = data.quotation_items.find(it => it.item_type === 'subscription_saas')
    if (recurring && recurring.subscription_period) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('deals') as any)
        .update({ deal_type: 'subscription', subscription_period: recurring.subscription_period })
        .eq('id', deal.id)
    }
  }

  // También registrar el archivo en `documents` para que aparezca en "Documentos por etapa"
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('documents') as any).insert({
    deal_id: deal.id,
    document_type: 'quotation',
    stage: 'quotation',
    file_url: publicUrl,
    file_name: data.quotation_file_name,
    mime_type: data.quotation_file_mime,
    uploaded_by: user.id,
    created_at: dealDate,
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('activities') as any).insert({
    activity_type: 'deal_created',
    deal_id: deal.id,
    company_id: data.company_id,
    title: `Trato creado: ${data.name}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: dealDate,
  })

  revalidatePath('/pipeline')
  return deal as { id: string }
}

/**
 * Editar metadatos del trato: fecha de creación, tipo, período de suscripción, fecha inicio.
 * El "no aplica" se pasa como null. Si no viene una key no se toca.
 */
export async function linkLeadToDeal(dealId: string, leadId: string | null) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin.from('deals') as any)
    .update({ lead_id: leadId, updated_at: new Date().toISOString() })
    .eq('id', dealId)
  if (error) throw new Error(error.message)
  revalidatePath(`/pipeline/${dealId}`)
}

export async function updateDealMeta(dealId: string, data: Partial<{
  created_at: string | null
  deal_type: 'subscription' | 'implementation' | 'consulting' | 'other'
  subscription_period: 'quarterly' | 'semiannual' | 'annual' | 'biannual' | 'triennial' | null
  subscription_start_date: string | null
  name: string
  notes: string | null
}>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  const payload: Record<string, unknown> = { ...data }
  if ('created_at' in data) {
    const v = data.created_at
    payload.created_at = v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null
  }
  payload.updated_at = new Date().toISOString()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin.from('deals') as any).update(payload).eq('id', dealId)
  if (error) throw new Error(error.message)

  revalidatePath(`/pipeline/${dealId}`)
  revalidatePath('/pipeline')
}

/**
 * Editar la fecha de entrada / salida de una etapa en el historial.
 * Útil para backfill de tratos que ya pasaron.
 *
 * Si `field = 'entered_at'` y la etapa es la ACTUAL del trato,
 * también se actualiza deals.stage_entered_at.
 */
export async function updateStageHistoryDate(
  dealId: string,
  historyId: string | null,
  stage: string,
  field: 'entered_at' | 'exited_at',
  value: string,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const iso = !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null
  if (!iso) throw new Error('Fecha inválida')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q = (admin.from('deal_stage_history') as any).update({ [field]: iso })
  const { error } = historyId
    ? await q.eq('id', historyId)
    : await q.eq('deal_id', dealId).eq('stage', stage)
  if (error) throw new Error(error.message)

  if (field === 'entered_at') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: d } = await (admin.from('deals') as any)
      .select('stage').eq('id', dealId).single()
    if (d?.stage === stage) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin.from('deals') as any)
        .update({ stage_entered_at: iso })
        .eq('id', dealId)
    }
  }

  revalidatePath(`/pipeline/${dealId}`)
}

// Alias para compatibilidad con código existente
export async function updateStageEntryDate(
  dealId: string,
  historyId: string | null,
  stage: string,
  enteredAt: string,
) {
  return updateStageHistoryDate(dealId, historyId, stage, 'entered_at', enteredAt)
}

/**
 * Registra una actividad (nota, llamada, reunión, whatsapp) en un trato.
 * Opcionalmente vincula un contacto y un performer (default: usuario actual).
 */
export async function addDealActivity(dealId: string, input: {
  activity_type: 'note' | 'call' | 'meeting_completed' | 'whatsapp_message'
  title?: string | null
  description: string
  contact_id?: string | null
  occurred_at?: string | null
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')
  if (!input.description?.trim()) throw new Error('La descripción es requerida')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // Fetch deal para asociar company_id
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: deal } = await (admin.from('deals') as any)
    .select('company_id').eq('id', dealId).single()

  const occurredAt = input.occurred_at && !Number.isNaN(Date.parse(input.occurred_at))
    ? new Date(input.occurred_at).toISOString()
    : new Date().toISOString()

  const typeLabels: Record<string, string> = {
    note: 'Nota',
    call: 'Llamada',
    meeting_completed: 'Reunión',
    whatsapp_message: 'WhatsApp',
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('activities') as any).insert({
    activity_type: input.activity_type,
    deal_id: dealId,
    contact_id: input.contact_id ?? null,
    company_id: deal?.company_id ?? null,
    title: input.title?.trim() || `${typeLabels[input.activity_type] ?? 'Actividad'} registrada`,
    description: input.description.trim(),
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: occurredAt,
  })

  revalidatePath(`/pipeline/${dealId}`)
}

export async function addNote(dealId: string, content: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('activities') as any).insert({
    activity_type: 'note',
    deal_id: dealId,
    title: content,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath(`/pipeline/${dealId}`)
}

export async function updateDealAssignment(dealId: string, profileId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('deals') as any)
    .update({ assigned_to: profileId, updated_at: new Date().toISOString() })
    .eq('id', dealId)

  if (error) throw new Error(error.message)
  revalidatePath(`/pipeline/${dealId}`)
}

export async function uploadQuotation(
  dealId: string,
  fileBase64: string,
  fileName: string,
  fileMime: string,
  amountCop: number,
  notes: string | null,
  quotationDate?: string | null,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // Use admin client to bypass RLS for storage and DB inserts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // Get next version number
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing } = await (admin.from('quotations') as any)
    .select('version_number')
    .eq('deal_id', dealId)
    .order('version_number', { ascending: false })
    .limit(1)
    .single()

  const versionNumber = existing ? (existing.version_number + 1) : 1
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `quotations/${dealId}/v${versionNumber}_${safeName}`

  const bytes = Uint8Array.from(atob(fileBase64), c => c.charCodeAt(0))
  const { error: storageErr } = await admin.storage
    .from('documents')
    .upload(filePath, bytes, { contentType: fileMime, upsert: false })

  if (storageErr) throw new Error(storageErr.message)

  const { data: { publicUrl } } = admin.storage.from('documents').getPublicUrl(filePath)

  const qDate = quotationDate
    ? new Date(quotationDate + 'T12:00:00').toISOString()
    : new Date().toISOString()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('quotations') as any).insert({
    deal_id: dealId,
    version_number: versionNumber,
    amount_cop: amountCop,
    file_url: publicUrl,
    file_name: fileName,
    is_accepted: false,
    notes,
    uploaded_by: user.id,
    created_at: qDate,
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('activities') as any).insert({
    activity_type: 'quotation_uploaded',
    deal_id: dealId,
    title: `Cotización v${versionNumber} subida — ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amountCop)}`,
    description: `Archivo: ${fileName}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: qDate,
    metadata: { file_url: publicUrl, file_name: fileName, mime_type: fileMime, version: versionNumber },
  })

  revalidatePath(`/pipeline/${dealId}`)
}

export async function uploadDocument(
  dealId: string,
  fileBase64: string,
  fileName: string,
  fileMime: string,
  documentType: string,
  stage: string,
  contractData?: {
    contract_duration?: string
    contract_start_date?: string
    payment_frequency?: string
    contract_value_cop?: number
  } | null,
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // Use admin client to bypass RLS
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  const safeDocName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `${documentType}/${dealId}/${Date.now()}_${safeDocName}`
  const bytes = Uint8Array.from(atob(fileBase64), c => c.charCodeAt(0))

  const { error: storageErr } = await admin.storage
    .from('documents')
    .upload(filePath, bytes, { contentType: fileMime, upsert: false })

  if (storageErr) throw new Error(storageErr.message)

  const { data: { publicUrl } } = admin.storage.from('documents').getPublicUrl(filePath)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('documents') as any).insert({
    deal_id: dealId,
    document_type: documentType,
    stage,
    file_url: publicUrl,
    file_name: fileName,
    mime_type: fileMime,
    uploaded_by: user.id,
    ...(contractData ?? {}),
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('activities') as any).insert({
    activity_type: 'document_uploaded',
    deal_id: dealId,
    title: `Documento subido: ${fileName}`,
    description: `Tipo: ${documentType}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
    metadata: { file_url: publicUrl, file_name: fileName, mime_type: fileMime, document_type: documentType },
  })

  revalidatePath(`/pipeline/${dealId}`)
}
