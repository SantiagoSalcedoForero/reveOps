'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { ScheduleMeetingModal } from './schedule-meeting-modal'

interface Profile { id: string; full_name: string; email: string; scheduling_enabled: boolean }
interface LeadOption    { id: string; name: string; email: string | null }
interface ContactOption { id: string; name: string; email: string | null }

export function ScheduleMeetingButton({
  profiles, leads, contacts,
}: {
  profiles: Profile[]
  leads: LeadOption[]
  contacts: ContactOption[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-lg transition-colors">
        <Plus className="w-3.5 h-3.5" />
        Nueva reunión
      </button>
      {open && <ScheduleMeetingModal profiles={profiles} leads={leads} contacts={contacts} onClose={() => setOpen(false)} />}
    </>
  )
}
