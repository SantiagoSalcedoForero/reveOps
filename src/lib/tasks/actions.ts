'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Task, TaskPriority, TaskStatus, TaskType } from './types'

async function admin() {
  try { return createAdminClient() } catch { return await createClient() }
}

export interface CreateTaskInput {
  title: string
  description?: string | null
  due_date?: string | null
  priority?: TaskPriority
  task_type?: TaskType | null
  related_lead_id?: string | null
  related_contact_id?: string | null
  related_company_id?: string | null
  related_deal_id?: string | null
  assigned_to?: string | null
  collaborator_ids?: string[]
  auto_generated?: boolean
}

export async function createTask(input: CreateTaskInput): Promise<{ id: string; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { id: '', error: 'No autenticado' }

  if (!input.title?.trim()) return { id: '', error: 'El título es requerido' }

  const client: any = await admin()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (client.from('tasks') as any).insert({
    title:               input.title.trim(),
    description:         input.description ?? null,
    due_date:            input.due_date ?? null,
    priority:            input.priority ?? 'medium',
    status:              'pending',
    task_type:           input.task_type ?? null,
    related_lead_id:     input.related_lead_id ?? null,
    related_contact_id:  input.related_contact_id ?? null,
    related_company_id:  input.related_company_id ?? null,
    related_deal_id:     input.related_deal_id ?? null,
    assigned_to:         input.assigned_to ?? user.id,
    collaborator_ids:    (input.collaborator_ids ?? []).filter(id => id !== (input.assigned_to ?? user.id)),
    created_by:          user.id,
    auto_generated:      input.auto_generated ?? false,
  }).select('id').single()

  if (error) return { id: '', error: error.message }

  revalidatePath('/tasks')
  if (input.related_lead_id)    revalidatePath(`/leads/${input.related_lead_id}`)
  if (input.related_contact_id) revalidatePath(`/contacts/${input.related_contact_id}`)
  if (input.related_company_id) revalidatePath(`/companies/${input.related_company_id}`)
  if (input.related_deal_id)    revalidatePath(`/pipeline/${input.related_deal_id}`)

  return { id: data.id, error: null }
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const client: any = await admin()
  const update: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (status === 'completed') update.completed_at = new Date().toISOString()
  else update.completed_at = null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: t, error } = await (client.from('tasks') as any)
    .update(update)
    .eq('id', taskId)
    .select('related_lead_id, related_contact_id, related_company_id, related_deal_id')
    .single()

  if (error) return { error: error.message }

  revalidatePath('/tasks')
  if (t?.related_lead_id)    revalidatePath(`/leads/${t.related_lead_id}`)
  if (t?.related_contact_id) revalidatePath(`/contacts/${t.related_contact_id}`)
  if (t?.related_company_id) revalidatePath(`/companies/${t.related_company_id}`)
  if (t?.related_deal_id)    revalidatePath(`/pipeline/${t.related_deal_id}`)
  return { error: null }
}

export async function deleteTask(taskId: string): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const client: any = await admin()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (client.from('tasks') as any)
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', taskId)

  if (error) return { error: error.message }
  revalidatePath('/tasks')
  return { error: null }
}

export async function updateTask(taskId: string, input: Partial<CreateTaskInput>): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const client: any = await admin()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (client.from('tasks') as any)
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', taskId)

  if (error) return { error: error.message }
  revalidatePath('/tasks')
  return { error: null }
}

export async function getTasksForEntity(
  entityType: 'lead' | 'contact' | 'company' | 'deal',
  entityId: string,
): Promise<Task[]> {
  const client: any = await admin()
  const col = entityType === 'lead' ? 'related_lead_id'
    : entityType === 'contact' ? 'related_contact_id'
    : entityType === 'company' ? 'related_company_id'
    : 'related_deal_id'

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (client.from('tasks') as any)
    .select('*')
    .eq(col, entityId)
    .is('deleted_at', null)
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  return (data ?? []) as Task[]
}
