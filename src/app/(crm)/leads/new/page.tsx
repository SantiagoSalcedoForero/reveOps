import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getAssignableProfiles } from '@/lib/users/queries'
import { NewLeadForm } from './_components/new-lead-form'

export default async function NewLeadPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profiles = await getAssignableProfiles()

  return (
    <div className="p-5 lg:p-7 max-w-2xl">
      <Link href="/leads" className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mb-5">
        <ChevronLeft className="w-3.5 h-3.5" />
        Leads
      </Link>
      <h1 className="text-xl font-bold text-gray-900 mb-6">Nuevo lead</h1>
      <NewLeadForm profiles={profiles} />
    </div>
  )
}
