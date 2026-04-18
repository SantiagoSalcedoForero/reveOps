import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ACTIVE_STAGES, STAGE_DOCUMENT_TYPES, type DealStage } from '@/lib/pipeline/types'

export const maxDuration = 60

/**
 * Upload a document linked to a deal, optionally to a *past* stage.
 * Rejects uploads to stages the deal hasn't reached yet.
 *
 * Form fields:
 *   file           — binary
 *   dealId         — uuid
 *   docType        — 'quotation' | 'contract' | ...
 *   stage          — DealStage (must be ≤ deal.current_stage)
 *   contractData?  — JSON string (only for contracts)
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  try {
    const form = await request.formData()
    const file = form.get('file') as File | null
    const dealId = form.get('dealId') as string | null
    const docType = form.get('docType') as string | null
    const targetStage = form.get('stage') as string | null
    const contractDataRaw = form.get('contractData') as string | null
    const quotationDataRaw = form.get('quotationData') as string | null

    if (!file || !dealId || !docType || !targetStage) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let admin: any
    try { admin = createAdminClient() } catch { admin = supabase }

    // Fetch the deal to validate current stage
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: deal, error: dealErr } = await (admin.from('deals') as any)
      .select('id, stage')
      .eq('id', dealId)
      .single()

    if (dealErr || !deal) {
      return NextResponse.json({ error: 'Trato no encontrado' }, { status: 404 })
    }

    // Validate that target stage ≤ current stage (can't upload to a future stage)
    const currentStageIdx = ACTIVE_STAGES.indexOf(deal.stage as DealStage)
    const targetStageIdx  = ACTIVE_STAGES.indexOf(targetStage as DealStage)
    if (currentStageIdx < 0 || targetStageIdx < 0) {
      return NextResponse.json({ error: 'Etapa inválida' }, { status: 400 })
    }
    if (targetStageIdx > currentStageIdx) {
      return NextResponse.json({
        error: `No puedes subir documentos a "${targetStage}" porque el trato aún no ha llegado a esa etapa.`,
      }, { status: 400 })
    }
    if (targetStage === 'lost') {
      return NextResponse.json({ error: 'No se pueden subir documentos a la etapa Perdido' }, { status: 400 })
    }

    // Validate docType is allowed for the target stage
    const allowedTypes = STAGE_DOCUMENT_TYPES[targetStage] ?? []
    if (allowedTypes.length > 0 && !allowedTypes.includes(docType)) {
      return NextResponse.json({
        error: `El tipo de documento "${docType}" no corresponde a la etapa "${targetStage}".`,
      }, { status: 400 })
    }

    // Upload file
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path = `${docType}/${dealId}/${Date.now()}_${safeName}`
    const bytes = new Uint8Array(await file.arrayBuffer())

    const { error: uploadErr } = await admin.storage
      .from('documents')
      .upload(path, bytes, { contentType: file.type || 'application/octet-stream', upsert: false })

    if (uploadErr) {
      return NextResponse.json({ error: `Storage: ${uploadErr.message}` }, { status: 500 })
    }

    const { data: { publicUrl } } = admin.storage.from('documents').getPublicUrl(path)

    // Parse contract data if present
    let contractData: Record<string, unknown> = {}
    if (contractDataRaw) {
      try { contractData = JSON.parse(contractDataRaw) } catch { /* ignore */ }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('documents') as any).insert({
      deal_id: dealId,
      document_type: docType,
      stage: targetStage,
      file_url: publicUrl,
      file_name: file.name,
      mime_type: file.type,
      uploaded_by: user.id,
      ...contractData,
    })

    // Si es una cotización, crear también versión en la tabla `quotations`
    if (docType === 'quotation' && quotationDataRaw) {
      try {
        const qd = JSON.parse(quotationDataRaw) as {
          quotation_date?: string
          quotation_currency?: 'COP' | 'USD'
          quotation_amount?: number
          quotation_notes?: string
          quotation_seats?: number
        }
        const qDate = qd.quotation_date
          ? new Date(qd.quotation_date + 'T12:00:00').toISOString()
          : new Date().toISOString()

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: last } = await (admin.from('quotations') as any)
          .select('version_number').eq('deal_id', dealId)
          .order('version_number', { ascending: false }).limit(1).maybeSingle()
        const versionNumber = last ? (last.version_number + 1) : 1

        const amountCop = qd.quotation_currency === 'USD'
          ? Math.round((qd.quotation_amount ?? 0) * 4200) // fallback TRM si no hay monto convertido
          : (qd.quotation_amount ?? 0)

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (admin.from('quotations') as any).insert({
          deal_id: dealId,
          version_number: versionNumber,
          amount_cop: amountCop,
          amount_usd: qd.quotation_currency === 'USD' ? (qd.quotation_amount ?? null) : null,
          currency: qd.quotation_currency ?? 'COP',
          file_url: publicUrl,
          file_name: file.name,
          file_size_bytes: file.size,
          notes: qd.quotation_notes ?? null,
          is_accepted: false,
          uploaded_by: user.id,
          created_at: qDate,
          seats: qd.quotation_seats ?? null,
        })

        // Refrescar el valor actual del trato al de la cotización más nueva
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (admin.from('deals') as any)
          .update({ current_value_cop: amountCop, currency: qd.quotation_currency ?? 'COP' })
          .eq('id', dealId)
      } catch (e) {
        console.error('Error creando registro de cotización:', e)
      }
    }

    // Activity
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('activities') as any).insert({
      activity_type: 'document_uploaded',
      deal_id: dealId,
      title: `Documento subido: ${file.name}`,
      description: `Tipo: ${docType} · Etapa: ${targetStage}`,
      performed_by: user.id,
      is_bot_activity: false,
      occurred_at: new Date().toISOString(),
      metadata: {
        file_url: publicUrl,
        file_name: file.name,
        mime_type: file.type,
        document_type: docType,
        stage: targetStage,
        size_bytes: file.size,
      },
    })

    revalidatePath(`/pipeline/${dealId}`)
    return NextResponse.json({ url: publicUrl, fileName: file.name })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
