export default function DashboardLoading() {
  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto animate-pulse">
      {/* Header */}
      <div className="mb-8">
        <div className="h-7 w-36 bg-zinc-200 rounded-lg" />
        <div className="h-4 w-56 bg-zinc-100 rounded-lg mt-2" />
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm">
            <div className="h-3 w-24 bg-zinc-200 rounded" />
            <div className="h-8 w-10 bg-zinc-200 rounded-lg mt-3" />
            <div className="h-3 w-36 bg-zinc-100 rounded mt-2" />
          </div>
        ))}
      </div>

      {/* Empty state placeholder */}
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-12 h-12 rounded-2xl bg-zinc-200 mb-4" />
        <div className="h-4 w-64 bg-zinc-200 rounded" />
        <div className="h-3 w-80 bg-zinc-100 rounded mt-2" />
      </div>
    </div>
  )
}
