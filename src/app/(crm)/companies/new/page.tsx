import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getAssignableProfiles } from '@/lib/users/queries'
import { NewCompanyForm } from './_components/new-company-form'

export default async function NewCompanyPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profiles = await getAssignableProfiles()

  return (
    <div className="p-5 lg:p-7 max-w-2xl">
      <Link href="/companies" className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mb-5">
        <ChevronLeft className="w-3.5 h-3.5" />
        Empresas
      </Link>
      <h1 className="text-xl font-bold text-gray-900 mb-6">Nueva empresa</h1>
      <NewCompanyForm profiles={profiles} />
    </div>
  )
}
