'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function updateContactNotes(contactId: string, notes: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('contacts') as any)
    .update({ notes, updated_at: new Date().toISOString() })
    .eq('id', contactId)

  if (error) throw new Error(error.message)
  revalidatePath(`/contacts/${contactId}`)
}

export async function createContact(data: {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  job_title?: string | null
  department?: string | null
  company_id?: string | null
  assigned_to?: string | null
  notes?: string | null
  is_primary_contact?: boolean
  created_at?: string | null
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const { created_at, ...rest } = data
  const manualCreatedAt = created_at && !Number.isNaN(Date.parse(created_at)) ? new Date(created_at).toISOString() : null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: contact, error } = await (supabase.from('contacts') as any)
    .insert({ ...rest, created_by: user.id, ...(manualCreatedAt ? { created_at: manualCreatedAt } : {}) })
    .select('id')
    .single()

  if (error) throw new Error(error.message)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from('activities') as any).insert({
    activity_type: 'note',
    contact_id: contact.id,
    company_id: data.company_id ?? null,
    title: `Contacto creado: ${data.first_name}${data.last_name ? ' ' + data.last_name : ''}`,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: new Date().toISOString(),
  })

  revalidatePath('/contacts')
  if (data.company_id) revalidatePath(`/companies/${data.company_id}`)
  return contact
}

export async function addContactActivity(contactId: string, data: {
  activity_type: string
  title: string
  description?: string | null
  occurred_at?: string
}): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('activities') as any).insert({
    activity_type: data.activity_type,
    contact_id: contactId,
    title: data.title,
    description: data.description || null,
    performed_by: user.id,
    is_bot_activity: false,
    occurred_at: data.occurred_at || new Date().toISOString(),
  })

  if (error) throw new Error(error.message)
  revalidatePath(`/contacts/${contactId}`)
}

export async function updateContact(contactId: string, data: Partial<{
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  job_title: string | null
  department: string | null
  company_id: string | null
  assigned_to: string | null
  is_primary_contact: boolean
  notes: string | null
  created_at: string | null
}>): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const payload: Record<string, unknown> = { ...data }
  if ('created_at' in data) {
    const v = data.created_at
    payload.created_at = v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('contacts') as any)
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', contactId)

  if (error) throw new Error(error.message)
  revalidatePath(`/contacts/${contactId}`)
  revalidatePath('/contacts')
}
