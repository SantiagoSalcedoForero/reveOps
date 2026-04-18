import { createClient } from '@/lib/supabase/server'
import { ContactsTable } from './_components/contacts-table'

const PAGE_SIZE = 25

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params  = await searchParams
  const supabase = await createClient()

  const page = Math.max(1, Number(params.page ?? 1))
  const from = (page - 1) * PAGE_SIZE
  const to   = from + PAGE_SIZE - 1

  let query = supabase
    .from('contacts')
    .select(
      `id, first_name, last_name, email, phone, job_title,
       is_primary_contact, created_at, company_id, avatar_url,
       company:companies!company_id(id, name),
       assignee:profiles!assigned_to(id, full_name, avatar_url)`,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, to)

  if (params.search) {
    const s = params.search
    query = query.or(
      `first_name.ilike.%${s}%,last_name.ilike.%${s}%,email.ilike.%${s}%`
    )
  }

  const { data: contacts, count } = await query

  return (
    <div className="p-5 lg:p-7">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Contactos</h1>
        <p className="text-xs text-gray-500 mt-0.5">Personas vinculadas a tus empresas</p>
      </div>
      <ContactsTable
        contacts={(contacts ?? []) as any}
        total={count ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        currentSearch={params.search}
      />
    </div>
  )
}
