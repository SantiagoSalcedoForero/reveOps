'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Competitor } from './types'

export async function getCompetitors(): Promise<Competitor[]> {
  let client: any
  try { client = createAdminClient() } catch { client = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (client.from('competitors') as any)
    .select('id, name, website, specialties, notes, created_at')
    .order('name')

  if (error || !data) return []
  return data as Competitor[]
}

export async function getCompetitorsWithStats(): Promise<Competitor[]> {
  let client: any
  try { client = createAdminClient() } catch { client = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: competitors } = await (client.from('competitors') as any)
    .select('id, name, website, specialties, notes, created_at')
    .order('name')

  if (!competitors) return []

  // Count deals lost to each competitor
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: deals } = await (client.from('deals') as any)
    .select('lost_to_competitor_id')
    .not('lost_to_competitor_id', 'is', null)

  const counts: Record<string, number> = {}
  for (const d of (deals ?? [])) {
    const cid = d.lost_to_competitor_id as string
    counts[cid] = (counts[cid] ?? 0) + 1
  }

  return (competitors as Competitor[]).map(c => ({
    ...c,
    deal_count: counts[c.id] ?? 0,
  }))
}

export async function createCompetitor(data: {
  name: string
  website?: string | null
  specialties?: string[]
  notes?: string | null
}): Promise<{ id: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  let client: any
  try { client = createAdminClient() } catch { client = supabase }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: comp, error } = await (client.from('competitors') as any)
    .insert({
      name: data.name,
      website: data.website || null,
      specialties: data.specialties ?? [],
      notes: data.notes || null,
    })
    .select('id')
    .single()

  if (error) throw new Error(error.message)
  revalidatePath('/competitors')
  return comp as { id: string }
}

export async function updateCompetitor(id: string, data: {
  name?: string
  website?: string | null
  specialties?: string[]
  notes?: string | null
}): Promise<void> {
  let client: any
  try { client = createAdminClient() } catch { client = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (client.from('competitors') as any)
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath('/competitors')
}

export async function deleteCompetitor(id: string): Promise<void> {
  let client: any
  try { client = createAdminClient() } catch { client = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (client.from('competitors') as any)
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath('/competitors')
}
