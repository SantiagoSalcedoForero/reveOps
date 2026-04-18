'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function updateProfileSettings(profileId: string, settings: {
  role?: string
  scheduling_enabled?: boolean
  scheduling_window_start?: string
  scheduling_window_end?: string
  scheduling_days?: number[]
}) {
  // Use admin client to bypass RLS on profiles table
  let client: any
  try { client = createAdminClient() } catch { client = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updated, error } = await (client.from('profiles') as any)
    .update({ ...settings, updated_at: new Date().toISOString() })
    .eq('id', profileId)
    .select('id')
  if (error) throw new Error(error.message)
  if (!updated || updated.length === 0) throw new Error('No se pudo actualizar el perfil. Verifica los permisos.')
  revalidatePath('/admin')
}

export async function updateStageProbability(stage: string, probability: number) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('stage_probabilities') as any)
    .upsert({ stage, probability }, { onConflict: 'stage' })
  if (error) throw new Error(error.message)
  revalidatePath('/admin')
  revalidatePath('/pipeline')
}

export async function addLostReason(stage: string, reason: string) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('pipeline_lost_reasons') as any)
    .insert({ stage, reason, is_active: true, sort_order: 99 })
  if (error) throw new Error(error.message)
  revalidatePath('/admin')
}

export async function toggleLostReason(id: string, isActive: boolean) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('pipeline_lost_reasons') as any)
    .update({ is_active: isActive })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/admin')
}

export async function updateRoutingConfig(config: {
  mode: string
  max_days_ahead?: number
  member_ids?: string[]
}) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('routing_config') as any)
    .upsert({ id: 1, mode: config.mode, max_days_ahead: config.max_days_ahead ?? 30 }, { onConflict: 'id' })

  if (config.member_ids) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase.from('routing_members') as any).delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (config.member_ids.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from('routing_members') as any)
        .insert(config.member_ids.map(pid => ({ profile_id: pid, is_active: true })))
    }
  }
  revalidatePath('/admin')
}

export async function saveRevenueTarget(year: number, month: number, targetCop: number) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('revenue_targets') as any)
    .upsert({ year, month, target_cop: targetCop }, { onConflict: 'year,month' })
  if (error) throw new Error(error.message)
  revalidatePath('/analytics')
  revalidatePath('/admin')
}

export async function saveAcquisitionCost(channel: string, year: number, month: number, amountCop: number) {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('acquisition_costs') as any)
    .upsert({ channel, year, month, amount_cop: amountCop }, { onConflict: 'channel,year,month' })
  if (error) throw new Error(error.message)
  revalidatePath('/analytics')
  revalidatePath('/admin')
}
