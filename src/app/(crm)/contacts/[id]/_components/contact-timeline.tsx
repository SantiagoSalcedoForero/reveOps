'use client'

import { addContactActivity } from '@/lib/contacts/actions'
import { Timeline, type ActivityItem } from '@/components/ui/timeline'
import { AddActivityForm } from '@/components/ui/add-activity-form'

interface Props {
  contactId: string
  activities: ActivityItem[]
}

export function ContactTimeline({ contactId, activities }: Props) {
  async function handleAdd(data: {
    activity_type: string
    title: string
    description?: string | null
    occurred_at?: string
  }) {
    await addContactActivity(contactId, data)
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <h2 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-4">
        Seguimiento
      </h2>

      <div className="mb-5">
        <AddActivityForm onSubmit={handleAdd} />
      </div>

      <Timeline activities={activities} />
    </div>
  )
}
