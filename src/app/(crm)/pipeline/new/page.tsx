import { createClient } from '@/lib/supabase/server'
import { getExchangeRate } from '@/lib/exchange-rate'
import { NewDealForm } from './_components/new-deal-form'

export default async function NewDealPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const { data: companiesRaw } = await supabase
    .from('companies')
    .select('id, name, nit')
    .order('name', { ascending: true })

  const companies = (companiesRaw ?? []) as { id: string; name: string; nit: string | null }[]
  const exchangeRate = await getExchangeRate()

  return (
    <div className="p-5 lg:p-7 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold text-gray-900 mb-1">Nuevo trato</h1>
      <p className="text-xs text-gray-500 mb-6">Completa los datos y sube la cotización inicial</p>
      <NewDealForm companies={companies} preselectedCompanyId={params.company_id} exchangeRate={exchangeRate} />
    </div>
  )
}
