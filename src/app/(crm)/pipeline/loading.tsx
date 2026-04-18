import { ACTIVE_STAGES, STAGE_LABELS } from '@/lib/pipeline/types'

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-3 animate-pulse">
      <div className="h-3 bg-gray-100 rounded w-3/4 mb-2" />
      <div className="h-2.5 bg-gray-100 rounded w-1/2 mb-3" />
      <div className="flex items-center justify-between">
        <div className="h-2.5 bg-gray-100 rounded w-16" />
        <div className="w-6 h-6 rounded-full bg-gray-100" />
      </div>
    </div>
  )
}

export default function PipelineLoading() {
  return (
    <div className="h-full flex flex-col">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-4">
        <div>
          <div className="h-5 w-28 bg-gray-100 rounded animate-pulse mb-1" />
          <div className="h-3 w-40 bg-gray-100 rounded animate-pulse" />
        </div>
        <div className="ml-auto h-8 w-28 bg-gray-100 rounded-lg animate-pulse" />
      </div>

      <div className="flex-1 overflow-x-auto p-5">
        <div className="flex gap-3 min-w-max">
          {ACTIVE_STAGES.map(stage => (
            <div key={stage} className="w-60 flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                  {STAGE_LABELS[stage]}
                </span>
                <div className="h-4 w-6 bg-gray-100 rounded animate-pulse" />
              </div>
              <div className="space-y-2">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
