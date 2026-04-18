'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

type EntityType = 'profile' | 'lead' | 'contact' | 'company'

const TABLE_MAP: Record<EntityType, { table: string; column: string }> = {
  profile: { table: 'profiles', column: 'avatar_url' },
  lead:    { table: 'leads',    column: 'avatar_url' },
  contact: { table: 'contacts', column: 'avatar_url' },
  company: { table: 'companies', column: 'logo_url' },
}

export async function uploadEntityImage(
  entityType: EntityType,
  entityId: string,
  base64: string,
  fileName: string,
  mimeType: string,
): Promise<{ url: string; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { url: '', error: 'No autenticado' }

  // Use admin client for storage and DB updates
  let client: ReturnType<typeof createAdminClient>
  try { client = createAdminClient() } catch { client = supabase as any }

  const bucket = 'avatars'
  const ext = fileName.split('.').pop() ?? 'jpg'
  const path = `${entityType}/${entityId}.${ext}`

  // Decode base64 to bytes
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))

  // Upload to storage (upsert to replace existing)
  const { error: uploadErr } = await client.storage
    .from(bucket)
    .upload(path, bytes, { contentType: mimeType, upsert: true })

  if (uploadErr) return { url: '', error: uploadErr.message }

  const { data: { publicUrl } } = client.storage.from(bucket).getPublicUrl(path)

  // Add cache buster to URL
  const urlWithBuster = `${publicUrl}?v=${Date.now()}`

  // Update the entity record
  const { table, column } = TABLE_MAP[entityType]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: dbErr } = await (client.from(table) as any)
    .update({ [column]: urlWithBuster })
    .eq('id', entityId)

  if (dbErr) return { url: '', error: dbErr.message }

  // Revalidate relevant paths
  if (entityType === 'profile') {
    revalidatePath('/profile')
    revalidatePath('/admin')
  } else if (entityType === 'lead') {
    revalidatePath(`/leads/${entityId}`)
    revalidatePath('/leads')
  } else if (entityType === 'contact') {
    revalidatePath(`/contacts/${entityId}`)
    revalidatePath('/contacts')
  } else if (entityType === 'company') {
    revalidatePath(`/companies/${entityId}`)
    revalidatePath('/companies')
  }

  return { url: urlWithBuster, error: null }
}
