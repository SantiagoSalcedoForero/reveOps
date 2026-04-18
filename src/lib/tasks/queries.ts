'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

async function admin() {
  try { return createAdminClient() } catch { return await createClient() }
}

export interface EntityOption {
  id: string
  name: string
  email?: string | null
}

export async function searchEntities(
  type: 'lead' | 'contact' | 'company' | 'deal',
  query: string,
): Promise<EntityOption[]> {
  const client: any = await admin()
  const q = query.trim().toLowerCase()

  if (type === 'lead') {
    let qb = (client.from('leads') as any)
      .select('id, first_name, last_name, email, company_name')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(20)
    if (q) {
      qb = qb.or(
        `first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,company_name.ilike.%${q}%`
      )
    }
    const { data } = await qb
    return ((data ?? []) as any[]).map(l => ({
      id: l.id,
      name: [l.first_name, l.last_name].filter(Boolean).join(' ') || l.email || l.company_name || 'Lead',
      email: l.email,
    }))
  }

  if (type === 'contact') {
    let qb = (client.from('contacts') as any)
      .select('id, first_name, last_name, email')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(20)
    if (q) {
      qb = qb.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%`)
    }
    const { data } = await qb
    return ((data ?? []) as any[]).map(c => ({
      id: c.id,
      name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Contacto',
      email: c.email,
    }))
  }

  if (type === 'company') {
    let qb = (client.from('companies') as any)
      .select('id, name, nit')
      .is('deleted_at', null)
      .order('name')
      .limit(20)
    if (q) qb = qb.or(`name.ilike.%${q}%,nit.ilike.%${q}%`)
    const { data } = await qb
    return ((data ?? []) as any[]).map(c => ({
      id: c.id,
      name: c.name,
      email: c.nit,
    }))
  }

  if (type === 'deal') {
    let qb = (client.from('deals') as any)
      .select('id, name, company:companies!company_id(name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(20)
    if (q) qb = qb.ilike('name', `%${q}%`)
    const { data } = await qb
    return ((data ?? []) as any[]).map(d => ({
      id: d.id,
      name: d.name,
      email: d.company?.name ?? null,
    }))
  }

  return []
}
