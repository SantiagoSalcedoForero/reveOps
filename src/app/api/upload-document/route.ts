import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export const maxDuration = 60

type EntityType = 'lead' | 'contact' | 'company' | 'deal'

/**
 * Upload a generic document (or meeting transcript) attached to any entity.
 * Uses multipart/form-data so it bypasses Server Action body size limits (~1MB → ~4.5MB).
 *
 * Form fields:
 *   file        — the file to upload
 *   entityType  — 'lead' | 'contact' | 'company' | 'deal'
 *   entityId    — uuid
 *   docType     — optional: 'transcript' | 'document' | etc.
 *   title       — optional human-readable title
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  try {
    const form = await request.formData()
    const file = form.get('file') as File | null
    const entityType = form.get('entityType') as EntityType | null
    const entityId = form.get('entityId') as string | null
    const docType = (form.get('docType') as string | null) ?? 'document'
    const titleParam = (form.get('title') as string | null) ?? null

    if (!file || !entityType || !entityId) {
      return NextResponse.json({ error: 'Faltan campos: file, entityType, entityId' }, { status: 400 })
    }
    if (!['lead', 'contact', 'company', 'deal'].includes(entityType)) {
      return NextResponse.json({ error: 'entityType inválido' }, { status: 400 })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let admin: any
    try { admin = createAdminClient() } catch { admin = supabase }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path = `${entityType}/${entityId}/${Date.now()}_${safeName}`
    const bytes = new Uint8Array(await file.arrayBuffer())

    const { error: uploadErr } = await admin.storage
      .from('documents')
      .upload(path, bytes, { contentType: file.type || 'application/octet-stream', upsert: false })

    if (uploadErr) {
      return NextResponse.json({ error: `Storage: ${uploadErr.message}` }, { status: 500 })
    }

    const { data: { publicUrl } } = admin.storage.from('documents').getPublicUrl(path)

    const title = titleParam ?? (docType === 'transcript' ? `Transcripción: ${file.name}` : `Documento: ${file.name}`)
    const activityType = docType === 'transcript' ? 'note' : 'document_uploaded'

    // Map entity to activity foreign keys
    const activityCols: Record<string, string | null> = {
      lead_id:    entityType === 'lead'    ? entityId : null,
      contact_id: entityType === 'contact' ? entityId : null,
      company_id: entityType === 'company' ? entityId : null,
      deal_id:    entityType === 'deal'    ? entityId : null,
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('activities') as any).insert({
      activity_type: activityType,
      ...activityCols,
      title,
      description: docType === 'transcript' ? 'Transcripción de reunión adjunta' : `Tipo: ${docType}`,
      performed_by: user.id,
      is_bot_activity: false,
      occurred_at: new Date().toISOString(),
      metadata: {
        file_url: publicUrl,
        file_name: file.name,
        mime_type: file.type,
        document_type: docType,
        size_bytes: file.size,
      },
    })

    if (entityType === 'lead')    revalidatePath(`/leads/${entityId}`)
    if (entityType === 'contact') revalidatePath(`/contacts/${entityId}`)
    if (entityType === 'company') revalidatePath(`/companies/${entityId}`)
    if (entityType === 'deal')    revalidatePath(`/pipeline/${entityId}`)

    return NextResponse.json({ url: publicUrl, fileName: file.name })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error subiendo' }, { status: 500 })
  }
}
