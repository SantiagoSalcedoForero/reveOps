import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { CEOView } from './_components/ceo-view'

export const dynamic = 'force-dynamic'

export default async function CEOPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (supabase.from('profiles') as any)
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'ceo'].includes(profile.role as string)) {
    redirect('/dashboard')
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-5 py-4 border-b border-gray-100 shrink-0">
        <h1 className="text-xl font-bold text-gray-900">Agentes</h1>
        <p className="text-xs text-gray-500 mt-0.5">Agentes de IA para análisis del negocio</p>
      </div>
      <div className="flex-1 overflow-hidden">
        <CEOView isAdmin={profile.role === 'admin'} />
      </div>
    </div>
  )
}
