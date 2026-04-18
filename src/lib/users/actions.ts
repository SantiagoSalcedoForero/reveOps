'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function inviteUser(email: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  // Only admins can invite — use admin client to bypass RLS
  let adminForCheck: any
  try { adminForCheck = createAdminClient() } catch { adminForCheck = supabase }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (adminForCheck.from('profiles') as any)
    .select('role')
    .eq('id', user.id)
    .single()
  if (profile && profile.role !== 'admin') return { error: 'Solo los administradores pueden invitar usuarios' }

  try {
    const admin = createAdminClient()
    const { error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/auth/callback`,
    })
    if (error) return { error: error.message }
    revalidatePath('/users')
    return { error: null }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Error al enviar invitación' }
  }
}

export async function updateProfile(data: {
  full_name?: string
  scheduling_enabled?: boolean
  scheduling_window_start?: string
  scheduling_window_end?: string
  scheduling_days?: number[]
}): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  // Use admin client to bypass RLS on profiles table
  let client: any
  try { client = createAdminClient() } catch { client = supabase }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updated, error } = await (client.from('profiles') as any)
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('id')

  if (error) return { error: error.message }
  if (!updated || updated.length === 0) return { error: 'No se pudo actualizar el perfil. Verifica los permisos.' }
  revalidatePath('/profile')
  revalidatePath('/admin')
  return { error: null }
}
