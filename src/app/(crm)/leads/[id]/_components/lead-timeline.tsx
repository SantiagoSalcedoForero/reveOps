'use client'

import { addLeadActivity } from '@/lib/leads/actions'
import { Timeline, type ActivityItem } from '@/components/ui/timeline'
import { AddActivityForm } from '@/components/ui/add-activity-form'

interface Props {
  leadId: string
  activities: ActivityItem[]
}

export function LeadTimeline({ leadId, activities }: Props) {
  async function handleAdd(data: {
    activity_type: string
    title: string
    description?: string | null
    occurred_at?: string
  }) {
    await addLeadActivity(leadId, data)
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 min-h-[280px]">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">
        Seguimiento
      </h2>

      <div className="mb-5">
        <AddActivityForm onSubmit={handleAdd} />
      </div>

      <Timeline activities={activities} />
    </div>
  )
}
