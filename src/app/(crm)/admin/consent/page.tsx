import Link from 'next/link'
import { ArrowLeft, Shield } from 'lucide-react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ConsentTableView } from './_components/consent-table-view'

export default async function ConsentRecordsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const client: any = (() => { try { return createAdminClient() } catch { return supabase } })()

  // Optional: check that the user is admin
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: profile } = await (client.from('profiles') as any)
    .select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') redirect('/admin')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: records } = await (client.from('consent_records') as any)
    .select(`
      id, email, lead_id, contact_id,
      consent_version, consent_text_hash,
      accepted_privacy_policy, accepted_data_processing, accepted_marketing,
      ip_address, user_agent, page_url, source,
      revoked_at, revoked_reason, created_at,
      lead:leads!lead_id(id, first_name, last_name)
    `)
    .order('created_at', { ascending: false })
    .limit(500)

  return (
    <div className="p-5 lg:p-7 max-w-6xl mx-auto">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 mb-4">
        <ArrowLeft className="w-3.5 h-3.5" />
        Admin
      </Link>
      <div className="mb-5 flex items-center gap-2">
        <Shield className="w-5 h-5 text-violet-500" />
        <div>
          <h1 className="text-xl font-bold text-gray-900">Registros de consentimiento</h1>
          <p className="text-xs text-gray-500 mt-0.5">Auditoría legal — GDPR / Ley 1581 / CCPA / LGPD</p>
        </div>
      </div>

      <ConsentTableView records={(records ?? []) as any} />
    </div>
  )
}
