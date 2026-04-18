'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, Circle, Clock, Trash2, AlertCircle } from 'lucide-react'
import {
  STATUS_LABELS, STATUS_STYLES,
  PRIORITY_LABELS, PRIORITY_STYLES,
  TYPE_LABELS, type Task, type TaskStatus,
} from '@/lib/tasks/types'
import { updateTaskStatus, deleteTask } from '@/lib/tasks/actions'
import { formatDateTime } from '@/lib/utils/time'
import { TaskCollaboratorsPopover } from './task-collaborators-popover'

interface TaskWithRelated extends Task {
  related_lead?: { id: string; first_name: string; last_name: string | null } | null
  related_contact?: { id: string; first_name: string; last_name: string | null } | null
  related_company?: { id: string; name: string } | null
  related_deal?: { id: string; name: string } | null
  assignee?: { id: string; full_name: string } | null
}

interface Props {
  tasks: TaskWithRelated[]
  showRelated?: boolean   // show related entity links (false on entity detail pages)
  profiles?: { id: string; full_name: string }[]
  currentUserId?: string
}

function isOverdue(due: string | null, status: TaskStatus): boolean {
  if (!due || status === 'completed' || status === 'cancelled') return false
  return new Date(due).getTime() < Date.now()
}

export function TaskList({ tasks, showRelated = true, profiles = [], currentUserId = '' }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState<string | null>(null)

  function toggle(task: TaskWithRelated) {
    setBusyId(task.id)
    const newStatus: TaskStatus = task.status === 'completed' ? 'pending' : 'completed'
    startTransition(async () => {
      await updateTaskStatus(task.id, newStatus)
      setBusyId(null)
      router.refresh()
    })
  }

  function handleDelete(taskId: string) {
    if (!confirm('¿Eliminar esta tarea?')) return
    setBusyId(taskId)
    startTransition(async () => {
      await deleteTask(taskId)
      setBusyId(null)
      router.refresh()
    })
  }

  if (tasks.length === 0) {
    return (
      <div className="text-center py-6">
        <Clock className="w-6 h-6 text-gray-300 mx-auto mb-1" />
        <p className="text-xs text-gray-400">Sin tareas</p>
      </div>
    )
  }

  return (
    <ul className="space-y-1.5">
      {tasks.map(t => {
        const overdue = isOverdue(t.due_date, t.status)
        const completed = t.status === 'completed'
        return (
          <li key={t.id}
            className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors ${
              completed ? 'bg-gray-50/50 border-gray-100' : overdue ? 'bg-red-50/40 border-red-200' : 'bg-white border-gray-200 hover:border-gray-300'
            } ${isPending && busyId === t.id ? 'opacity-50' : ''}`}
          >
            <button onClick={() => toggle(t)} disabled={isPending}
              className={`mt-0.5 shrink-0 transition-colors ${completed ? 'text-green-500' : overdue ? 'text-red-400 hover:text-green-500' : 'text-gray-300 hover:text-violet-500'}`}>
              {completed ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-2 flex-wrap">
                <p className={`text-xs font-medium ${completed ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                  {t.title}
                </p>
                {t.priority !== 'medium' && !completed && (
                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${PRIORITY_STYLES[t.priority]}`}>
                    {PRIORITY_LABELS[t.priority]}
                  </span>
                )}
                {t.task_type && (
                  <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">
                    {TYPE_LABELS[t.task_type]}
                  </span>
                )}
                {!completed && (
                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${STATUS_STYLES[t.status]}`}>
                    {STATUS_LABELS[t.status]}
                  </span>
                )}
              </div>

              {t.description && (
                <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{t.description}</p>
              )}

              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {t.due_date && (
                  <span className={`text-[10px] inline-flex items-center gap-1 ${overdue ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
                    {overdue && <AlertCircle className="w-2.5 h-2.5" />}
                    <Clock className="w-2.5 h-2.5" />
                    {formatDateTime(t.due_date)}
                  </span>
                )}
                {t.assignee && (
                  <span className="text-[10px] text-gray-500">→ {t.assignee.full_name}</span>
                )}
                {profiles.length > 0 && (
                  <TaskCollaboratorsPopover
                    taskId={t.id}
                    assignedTo={t.assigned_to}
                    collaboratorIds={(t.collaborator_ids ?? []) as string[]}
                    profiles={profiles}
                    currentUserId={currentUserId}
                  />
                )}
                {t.auto_generated && (
                  <span className="text-[10px] text-violet-500 italic">auto</span>
                )}

                {showRelated && (
                  <>
                    {t.related_lead && (
                      <Link href={`/leads/${t.related_lead.id}`} className="text-[10px] text-violet-600 hover:underline">
                        Lead: {[t.related_lead.first_name, t.related_lead.last_name].filter(Boolean).join(' ')}
                      </Link>
                    )}
                    {t.related_contact && (
                      <Link href={`/contacts/${t.related_contact.id}`} className="text-[10px] text-violet-600 hover:underline">
                        Contacto: {[t.related_contact.first_name, t.related_contact.last_name].filter(Boolean).join(' ')}
                      </Link>
                    )}
                    {t.related_company && (
                      <Link href={`/companies/${t.related_company.id}`} className="text-[10px] text-violet-600 hover:underline">
                        Empresa: {t.related_company.name}
                      </Link>
                    )}
                    {t.related_deal && (
                      <Link href={`/pipeline/${t.related_deal.id}`} className="text-[10px] text-violet-600 hover:underline">
                        Trato: {t.related_deal.name}
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>

            <button onClick={() => handleDelete(t.id)} disabled={isPending}
              className="p-1 text-gray-300 hover:text-red-500 transition-colors shrink-0">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
