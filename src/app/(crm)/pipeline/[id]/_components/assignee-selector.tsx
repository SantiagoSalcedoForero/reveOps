'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateDealAssignment } from '@/lib/pipeline/actions'
import { Avatar } from '@/components/ui/avatar'

interface Profile { id: string; full_name: string; avatar_url: string | null }

interface Props {
  dealId: string
  currentAssigneeId: string | null
  profiles: Profile[]
}

export function AssigneeSelector({ dealId, currentAssigneeId, profiles }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [selected, setSelected] = useState(currentAssigneeId ?? '')
  const [error, setError] = useState<string | null>(null)

  const current = profiles.find(p => p.id === selected)

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newId = e.target.value
    setSelected(newId)
    startTransition(async () => {
      try {
        await updateDealAssignment(dealId, newId)
        setError(null)
        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error')
        setSelected(currentAssigneeId ?? '')
      }
    })
  }

  return (
    <div className="space-y-1.5">
      {current && (
        <div className="flex items-center gap-2 mb-2">
          <Avatar name={current.full_name} imageUrl={current.avatar_url} size="sm" />
          <span className="text-xs text-gray-700">{current.full_name}</span>
        </div>
      )}
      <select
        value={selected}
        onChange={handleChange}
        disabled={isPending}
        className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 bg-white disabled:opacity-60"
      >
        <option value="">Sin asignar</option>
        {profiles.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
      </select>
      {error && <p className="text-[10px] text-red-500">{error}</p>}
    </div>
  )
}
