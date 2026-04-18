'use client'

import { useState } from 'react'
import { Plus, ListTodo } from 'lucide-react'
import { TaskList } from './task-list'
import { TaskFormModal } from './task-form-modal'
import { CollapsibleCard } from '@/components/ui/collapsible-card'

interface Profile { id: string; full_name: string }
interface SuggestedContact { id: string; name: string; email?: string | null }

interface Props {
  entityType: 'lead' | 'contact' | 'company' | 'deal'
  entityId: string
  tasks: any[]
  profiles: Profile[]
  currentUserId: string
  /** Contactos sugeridos (p.ej. los de la empresa del trato) */
  suggestedContacts?: SuggestedContact[]
}

export function EntityTasksSection({ entityType, entityId, tasks, profiles, currentUserId, suggestedContacts }: Props) {
  const [showForm, setShowForm] = useState(false)

  const defaults = {
    defaultLeadId:    entityType === 'lead'    ? entityId : undefined,
    defaultContactId: entityType === 'contact' ? entityId : undefined,
    defaultCompanyId: entityType === 'company' ? entityId : undefined,
    defaultDealId:    entityType === 'deal'    ? entityId : undefined,
  }

  return (
    <>
      <CollapsibleCard
        storageKey={`collapsed:${entityType}:${entityId}:tasks`}
        maxHeight="400px"
        header={
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide inline-flex items-center gap-1.5">
              <ListTodo className="w-3.5 h-3.5" />
              Tareas ({tasks.length})
            </p>
            <button onClick={e => { e.stopPropagation(); setShowForm(true) }}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600 hover:text-violet-700">
              <Plus className="w-3 h-3" />
              Nueva tarea
            </button>
          </div>
        }
      >
        <TaskList tasks={tasks} showRelated={false} profiles={profiles} currentUserId={currentUserId} />
      </CollapsibleCard>

      {showForm && (
        <TaskFormModal
          profiles={profiles}
          currentUserId={currentUserId}
          suggestedContacts={suggestedContacts}
          {...defaults}
          onClose={() => setShowForm(false)}
        />
      )}
    </>
  )
}
