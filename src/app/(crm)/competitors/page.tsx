import { getCompetitorsWithStats } from '@/lib/competitors/actions'
import { CompetitorsView } from './_components/competitors-view'

export default async function CompetitorsPage() {
  const competitors = await getCompetitorsWithStats()

  return (
    <div className="p-5 lg:p-7">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900">Competencia</h1>
        <p className="text-xs text-gray-500 mt-0.5">Registro y seguimiento de competidores</p>
      </div>
      <CompetitorsView competitors={competitors} />
    </div>
  )
}
