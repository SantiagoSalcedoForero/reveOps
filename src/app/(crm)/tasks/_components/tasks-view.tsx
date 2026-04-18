'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { TaskList } from '@/components/tasks/task-list'
import { TaskFormModal } from '@/components/tasks/task-form-modal'

interface Profile { id: string; full_name: string }

interface Props {
  tasks: any[]
  profiles: Profile[]
  currentUserId: string
  currentFilter: string
}

const FILTERS = [
  { key: 'mine',      label: 'Mías' },
  { key: 'today',     label: 'Hoy' },
  { key: 'overdue',   label: 'Vencidas' },
  { key: 'completed', label: 'Completadas' },
  { key: 'all',       label: 'Todas' },
]

export function TasksView({ tasks, profiles, currentUserId, currentFilter }: Props) {
  const [showForm, setShowForm] = useState(false)

  return (
    <>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        {/* Filters */}
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <Link key={f.key} href={`/tasks?filter=${f.key}`}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                currentFilter === f.key
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
              }`}>
              {f.label}
            </Link>
          ))}
        </div>

        <button onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors">
          <Plus className="w-3.5 h-3.5" />
          Nueva tarea
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <p className="text-xs text-gray-500 mb-3">{tasks.length} {tasks.length === 1 ? 'tarea' : 'tareas'}</p>
        <TaskList tasks={tasks} showRelated profiles={profiles} currentUserId={currentUserId} />
      </div>

      {showForm && (
        <TaskFormModal profiles={profiles} currentUserId={currentUserId} onClose={() => setShowForm(false)} />
      )}
    </>
  )
}
