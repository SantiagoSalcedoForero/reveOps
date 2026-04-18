'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export type EntityType = 'lead' | 'contact' | 'company' | 'deal'

const TABLE: Record<EntityType, string> = {
  lead: 'leads',
  contact: 'contacts',
  company: 'companies',
  deal: 'deals',
}

const LIST_PATH: Record<EntityType, string> = {
  lead: '/leads',
  contact: '/contacts',
  company: '/companies',
  deal: '/pipeline',
}

async function getAdmin() {
  try { return createAdminClient() } catch {
    return await createClient()
  }
}

export async function deleteEntity(
  entityType: EntityType,
  entityId: string,
  options: {
    hardDelete: boolean
    cascade: boolean    // only relevant for company
  },
): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const admin: any = await getAdmin()
  const table = TABLE[entityType]

  // Fetch entity snapshot
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: entity, error: fetchErr } = await (admin.from(table) as any)
    .select('*')
    .eq('id', entityId)
    .single()

  if (fetchErr || !entity) return { error: 'Entidad no encontrada' }

  const entityName = entity.name ?? [entity.first_name, entity.last_name].filter(Boolean).join(' ') ?? entity.id

  // Collect cascade ids for companies
  const cascadeIds: Record<string, string[]> = {}

  if (entityType === 'company' && options.cascade) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: cascadeContacts } = await (admin.from('contacts') as any)
      .select('id').eq('company_id', entityId)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: cascadeDeals } = await (admin.from('deals') as any)
      .select('id').eq('company_id', entityId)

    cascadeIds.contacts = (cascadeContacts ?? []).map((r: any) => r.id)
    cascadeIds.deals = (cascadeDeals ?? []).map((r: any) => r.id)
  }

  const now = new Date().toISOString()

  if (options.hardDelete) {
    // Hard delete: cascade first, then the entity
    if (entityType === 'company' && options.cascade) {
      for (const contactId of cascadeIds.contacts ?? []) {
        await admin.from('activities').delete().eq('contact_id', contactId)
        await admin.from('contacts').delete().eq('id', contactId)
      }
      for (const dealId of cascadeIds.deals ?? []) {
        await admin.from('activities').delete().eq('deal_id', dealId)
        await admin.from('quotations').delete().eq('deal_id', dealId)
        await admin.from('deals').delete().eq('id', dealId)
      }
    }

    // Delete related activities
    if (entityType === 'lead')    await admin.from('activities').delete().eq('lead_id', entityId)
    if (entityType === 'contact') await admin.from('activities').delete().eq('contact_id', entityId)
    if (entityType === 'deal') {
      await admin.from('activities').delete().eq('deal_id', entityId)
      await admin.from('quotations').delete().eq('deal_id', entityId)
    }
    if (entityType === 'company') await admin.from('activities').delete().eq('company_id', entityId)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (admin.from(table) as any).delete().eq('id', entityId)
    if (error) return { error: error.message }
  } else {
    // Soft delete: mark deleted_at
    if (entityType === 'company' && options.cascade) {
      for (const contactId of cascadeIds.contacts ?? []) {
        await admin.from('contacts').update({ deleted_at: now }).eq('id', contactId)
      }
      for (const dealId of cascadeIds.deals ?? []) {
        await admin.from('deals').update({ deleted_at: now }).eq('id', dealId)
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (admin.from(table) as any)
      .update({ deleted_at: now })
      .eq('id', entityId)
    if (error) return { error: error.message }

    // Save to recycle bin
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin.from('deleted_entities') as any).insert({
      entity_type: entityType,
      entity_id: entityId,
      entity_name: entityName,
      snapshot: entity,
      cascade_ids: cascadeIds,
      deleted_by: user.id,
    })
  }

  revalidatePath(LIST_PATH[entityType])
  revalidatePath('/admin')
  return { error: null }
}

export async function restoreEntity(recycleId: string): Promise<{ error: string | null }> {
  const admin: any = await getAdmin()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rec, error: fetchErr } = await (admin.from('deleted_entities') as any)
    .select('*')
    .eq('id', recycleId)
    .single()

  if (fetchErr || !rec) return { error: 'Registro no encontrado' }

  const table = TABLE[rec.entity_type as EntityType]
  const cascadeIds = (rec.cascade_ids ?? {}) as Record<string, string[]>

  // Restore main entity
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin.from(table) as any)
    .update({ deleted_at: null })
    .eq('id', rec.entity_id)
  if (error) return { error: error.message }

  // Restore cascade
  for (const id of cascadeIds.contacts ?? []) {
    await admin.from('contacts').update({ deleted_at: null }).eq('id', id)
  }
  for (const id of cascadeIds.deals ?? []) {
    await admin.from('deals').update({ deleted_at: null }).eq('id', id)
  }

  // Mark as restored in recycle bin
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('deleted_entities') as any)
    .update({ restored_at: new Date().toISOString() })
    .eq('id', recycleId)

  revalidatePath('/admin')
  revalidatePath(LIST_PATH[rec.entity_type as EntityType])
  return { error: null }
}

export async function permanentDeleteFromRecycleBin(recycleId: string): Promise<{ error: string | null }> {
  const admin: any = await getAdmin()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rec } = await (admin.from('deleted_entities') as any)
    .select('entity_type, entity_id, cascade_ids')
    .eq('id', recycleId)
    .single()

  if (!rec) return { error: 'Registro no encontrado' }

  const table = TABLE[rec.entity_type as EntityType]
  const cascadeIds = (rec.cascade_ids ?? {}) as Record<string, string[]>

  // Permanent delete cascade
  for (const contactId of cascadeIds.contacts ?? []) {
    await admin.from('activities').delete().eq('contact_id', contactId)
    await admin.from('contacts').delete().eq('id', contactId)
  }
  for (const dealId of cascadeIds.deals ?? []) {
    await admin.from('activities').delete().eq('deal_id', dealId)
    await admin.from('quotations').delete().eq('deal_id', dealId)
    await admin.from('deals').delete().eq('id', dealId)
  }

  // Delete related
  if (rec.entity_type === 'lead')    await admin.from('activities').delete().eq('lead_id', rec.entity_id)
  if (rec.entity_type === 'contact') await admin.from('activities').delete().eq('contact_id', rec.entity_id)
  if (rec.entity_type === 'deal') {
    await admin.from('activities').delete().eq('deal_id', rec.entity_id)
    await admin.from('quotations').delete().eq('deal_id', rec.entity_id)
  }
  if (rec.entity_type === 'company') await admin.from('activities').delete().eq('company_id', rec.entity_id)

  // Permanent delete entity
  await admin.from(table).delete().eq('id', rec.entity_id)

  // Remove from recycle bin
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('deleted_entities') as any).delete().eq('id', recycleId)

  revalidatePath('/admin')
  return { error: null }
}

export async function deleteEntityAndRedirect(
  entityType: EntityType,
  entityId: string,
  options: { hardDelete: boolean; cascade: boolean },
) {
  const result = await deleteEntity(entityType, entityId, options)
  if (result.error) throw new Error(result.error)
  redirect(LIST_PATH[entityType])
}
