import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export const maxDuration = 30

type EntityType = 'profile' | 'lead' | 'contact' | 'company'

const TABLE_MAP: Record<EntityType, { table: string; column: string }> = {
  profile: { table: 'profiles', column: 'avatar_url' },
  lead:    { table: 'leads',    column: 'avatar_url' },
  contact: { table: 'contacts', column: 'avatar_url' },
  company: { table: 'companies', column: 'logo_url' },
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  try {
    const form = await request.formData()
    const file = form.get('file') as File | null
    const entityType = form.get('entityType') as EntityType | null
    const entityId = form.get('entityId') as string | null

    if (!file || !entityType || !entityId) {
      return NextResponse.json({ error: 'Faltan campos: file, entityType, entityId' }, { status: 400 })
    }
    if (!(entityType in TABLE_MAP)) {
      return NextResponse.json({ error: 'entityType inválido' }, { status: 400 })
    }
    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Solo se aceptan imágenes' }, { status: 400 })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let client: any
    try { client = createAdminClient() } catch { client = supabase }

    const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext) ? ext : 'jpg'
    const path = `${entityType}/${entityId}.${safeExt}`

    const bytes = new Uint8Array(await file.arrayBuffer())

    const { error: uploadErr } = await client.storage
      .from('avatars')
      .upload(path, bytes, { contentType: file.type, upsert: true })

    if (uploadErr) {
      return NextResponse.json({ error: `Storage: ${uploadErr.message}` }, { status: 500 })
    }

    const { data: { publicUrl } } = client.storage.from('avatars').getPublicUrl(path)
    const urlWithBuster = `${publicUrl}?v=${Date.now()}`

    const { table, column } = TABLE_MAP[entityType]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: dbErr } = await (client.from(table) as any)
      .update({ [column]: urlWithBuster })
      .eq('id', entityId)

    if (dbErr) {
      return NextResponse.json({ error: `DB: ${dbErr.message}` }, { status: 500 })
    }

    // Revalidate
    if (entityType === 'profile') {
      revalidatePath('/profile'); revalidatePath('/admin')
    } else if (entityType === 'lead') {
      revalidatePath(`/leads/${entityId}`); revalidatePath('/leads')
    } else if (entityType === 'contact') {
      revalidatePath(`/contacts/${entityId}`); revalidatePath('/contacts')
    } else if (entityType === 'company') {
      revalidatePath(`/companies/${entityId}`); revalidatePath('/companies')
    }

    return NextResponse.json({ url: urlWithBuster })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error subiendo imagen' }, { status: 500 })
  }
}
