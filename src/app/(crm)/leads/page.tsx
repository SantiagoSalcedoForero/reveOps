import { createClient } from '@/lib/supabase/server'
import { LeadsTable } from './_components/leads-table'
import { LeadsFilters } from './_components/leads-filters'
import type { LeadRow } from '@/lib/leads/types'

const PAGE_SIZE = 25

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const page = Math.max(1, Number(params.page ?? 1))
  const from = (page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  let query = supabase
    .from('leads')
    .select(
      `id, first_name, last_name, email, phone, company_name,
       job_title, status, score, source, avatar_url, created_at, assigned_to, company_id,
       assignee:profiles!assigned_to(id, full_name, avatar_url),
       company:companies!company_id(id, name)`,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, to)

  // Hide converted leads from the table (they are now contacts)
  if (params.status) query = query.eq('status', params.status)
  else query = query.neq('status', 'converted')
  if (params.source) query = query.eq('source', params.source)
  if (params.search) {
    const s = params.search
    query = query.or(
      `first_name.ilike.%${s}%,last_name.ilike.%${s}%,email.ilike.%${s}%,company_name.ilike.%${s}%`
    )
  }

  const { data: leads, count } = await query

  return (
    <div className="p-5 lg:p-7">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Leads</h1>
        <p className="text-xs text-gray-500 mt-0.5">Gestiona y califica tus prospectos</p>
      </div>

      <LeadsFilters
        total={count ?? 0}
        currentStatus={params.status}
        currentSource={params.source}
        currentSearch={params.search}
      />

      <LeadsTable
        leads={(leads ?? []) as unknown as LeadRow[]}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
      />
    </div>
  )
}
