'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus } from 'lucide-react'
import { updateTask } from '@/lib/tasks/actions'

interface Profile { id: string; full_name: string }

export function TaskCollaboratorsPopover({
  taskId, assignedTo, collaboratorIds, profiles, currentUserId,
}: {
  taskId: string
  assignedTo: string | null
  collaboratorIds: string[]
  profiles: Profile[]
  currentUserId: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [ids, setIds] = useState<string[]>(collaboratorIds ?? [])
  const [isPending, startTransition] = useTransition()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function click(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', click)
    return () => document.removeEventListener('mousedown', click)
  }, [open])

  function toggle(id: string) {
    setIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id])
  }
  function save() {
    const clean = ids.filter(id => id !== assignedTo)
    startTransition(async () => {
      await updateTask(taskId, { collaborator_ids: clean })
      setOpen(false)
      router.refresh()
    })
  }

  const selectable = profiles.filter(p => p.id !== (assignedTo ?? currentUserId))
  const count = (collaboratorIds ?? []).length

  return (
    <div ref={ref} className="relative inline-block">
      <button type="button" onClick={() => setOpen(o => !o)}
        title={count > 0 ? `${count} colaborador${count !== 1 ? 'es' : ''}` : 'Invitar colaboradores'}
        className="inline-flex items-center gap-1 text-[10px] text-gray-500 hover:text-violet-600 hover:bg-violet-50 px-1.5 py-0.5 rounded transition-colors">
        <UserPlus className="w-3 h-3" />
        {count > 0 ? `+${count}` : 'invitar'}
      </button>

      {open && (
        <div className="absolute z-30 right-0 mt-1 w-64 bg-white border border-gray-200 rounded-xl shadow-lg p-3">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-2">Colaboradores</p>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {selectable.length === 0 && <p className="text-[11px] text-gray-400">Sin otros usuarios</p>}
            {selectable.map(p => {
              const active = ids.includes(p.id)
              return (
                <button key={p.id} type="button" onClick={() => toggle(p.id)}
                  className={`px-2 py-0.5 text-[10px] rounded-full border transition-colors ${
                    active
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                  }`}>
                  {active ? '✓ ' : ''}{p.full_name}
                </button>
              )
            })}
          </div>
          <div className="flex gap-1.5 justify-end">
            <button onClick={() => { setIds(collaboratorIds ?? []); setOpen(false) }}
              disabled={isPending}
              className="px-2 py-1 text-[10px] text-gray-500 hover:text-gray-700">Cancelar</button>
            <button onClick={save} disabled={isPending}
              className="px-2.5 py-1 text-[10px] font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-md">
              {isPending ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
