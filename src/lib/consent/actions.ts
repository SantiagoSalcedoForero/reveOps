'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * DESTRUCTIVE: borra un registro de consentimiento de forma permanente.
 *
 * Esto elimina evidencia legal (GDPR / Ley 1581 / CCPA). Solo debe usarse
 * por solicitud explícita del titular (derecho al olvido / RTBF) o por
 * errores evidentes de captura. Requiere rol admin.
 *
 * La UI debe pedir doble confirmación antes de llamar esta acción.
 */
export async function deleteConsentRecord(
  id: string,
  confirmEmail: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!id) return { ok: false, error: 'id requerido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'no autenticado' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = supabase }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (admin.from('profiles') as any)
    .select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') return { ok: false, error: 'solo admin' }

  // Validar que el email del registro coincide con lo que el admin tipeó
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: record } = await (admin.from('consent_records') as any)
    .select('email').eq('id', id).single()
  if (!record) return { ok: false, error: 'registro no encontrado' }
  if (record.email.toLowerCase() !== confirmEmail.trim().toLowerCase()) {
    return { ok: false, error: 'el email de confirmación no coincide' }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin.from('consent_records') as any).delete().eq('id', id)
  if (error) return { ok: false, error: error.message }

  revalidatePath('/admin/consent')
  return { ok: true }
}
