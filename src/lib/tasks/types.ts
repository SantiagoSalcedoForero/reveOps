export const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const TASK_TYPES = ['call', 'email', 'meeting', 'follow_up', 'review', 'other'] as const
export type TaskType = (typeof TASK_TYPES)[number]

export interface Task {
  id: string
  title: string
  description: string | null
  due_date: string | null
  priority: TaskPriority
  status: TaskStatus
  task_type: TaskType | null
  related_lead_id: string | null
  related_contact_id: string | null
  related_company_id: string | null
  related_deal_id: string | null
  assigned_to: string | null
  collaborator_ids: string[] | null
  created_by: string | null
  auto_generated: boolean
  created_at: string
  updated_at: string
  completed_at: string | null
  deleted_at: string | null
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending:     'Pendiente',
  in_progress: 'En progreso',
  completed:   'Completada',
  cancelled:   'Cancelada',
}

export const STATUS_STYLES: Record<TaskStatus, string> = {
  pending:     'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  completed:   'bg-green-50 text-green-700 border-green-200',
  cancelled:   'bg-zinc-50 text-zinc-600 border-zinc-200',
}

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low:    'Baja',
  medium: 'Media',
  high:   'Alta',
  urgent: 'Urgente',
}

export const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low:    'bg-gray-50 text-gray-600',
  medium: 'bg-blue-50 text-blue-600',
  high:   'bg-amber-50 text-amber-600',
  urgent: 'bg-red-50 text-red-700',
}

export const TYPE_LABELS: Record<TaskType, string> = {
  call:      'Llamada',
  email:     'Email',
  meeting:   'Reunión',
  follow_up: 'Seguimiento',
  review:    'Revisar',
  other:     'Otra',
}
