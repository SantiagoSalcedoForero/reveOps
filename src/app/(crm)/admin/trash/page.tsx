import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { TrashView } from './_components/trash-view'

export default async function TrashPage() {
  const admin = (() => { try { return createAdminClient() } catch { return null } })()
  const supabase = await createClient()
  const client: any = admin ?? supabase

  const { data: items } = await (client.from('deleted_entities') as any)
    .select('id, entity_type, entity_id, entity_name, deleted_at, restored_at, deleted_by, cascade_ids')
    .is('restored_at', null)
    .order('deleted_at', { ascending: false })
    .limit(200)

  return (
    <div className="p-5 lg:p-7 max-w-4xl mx-auto">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 mb-4">
        <ArrowLeft className="w-3.5 h-3.5" />
        Admin
      </Link>
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Papelera</h1>
        <p className="text-xs text-gray-500 mt-0.5">Elementos eliminados (puedes restaurarlos o borrarlos definitivamente)</p>
      </div>
      <TrashView items={(items ?? []) as any} />
    </div>
  )
}
