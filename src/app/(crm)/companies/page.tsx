import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { CompaniesTable } from './_components/companies-table'

const PAGE_SIZE = 25

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params   = await searchParams
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let client: any
  try { client = createAdminClient() } catch { client = supabase }

  const page = Math.max(1, Number(params.page ?? 1))
  const from = (page - 1) * PAGE_SIZE
  const to   = from + PAGE_SIZE - 1

  let query = client
    .from('companies')
    .select(
      `id, name, industry, size_range, city, website, nit, auto_created, created_at, logo_url,
       contacts:contacts!company_id(count),
       deals:deals!company_id(count)`,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, to)

  if (params.search) {
    query = query.ilike('name', `%${params.search}%`)
  }
  if (params.industry) {
    query = query.eq('industry', params.industry)
  }

  const { data: companies, count } = await query

  // Fetch distinct industries for the filter
  const { data: industryRows } = await client
    .from('companies')
    .select('industry')
    .not('industry', 'is', null)

  const industries = [...new Set((industryRows ?? []).map((r: any) => r.industry).filter(Boolean))] as string[]

  return (
    <div className="p-5 lg:p-7">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Empresas</h1>
        <p className="text-xs text-gray-500 mt-0.5">Organizaciones vinculadas a tus tratos y contactos</p>
      </div>
      <CompaniesTable
        companies={(companies ?? []) as any}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        currentSearch={params.search}
        currentIndustry={params.industry}
        industries={industries}
      />
    </div>
  )
}
