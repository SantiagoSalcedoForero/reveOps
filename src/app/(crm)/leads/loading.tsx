export default function LeadsLoading() {
  return (
    <div className="p-5 lg:p-7 animate-pulse">
      {/* Header */}
      <div className="mb-5">
        <div className="h-6 w-16 bg-gray-200 rounded-lg" />
        <div className="h-3 w-40 bg-gray-100 rounded mt-1.5" />
      </div>

      {/* Filters bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4 flex gap-2">
        <div className="h-7 flex-1 bg-gray-100 rounded-lg" />
        <div className="h-7 w-32 bg-gray-100 rounded-lg" />
        <div className="h-7 w-32 bg-gray-100 rounded-lg" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="flex gap-4 px-4 py-3 border-b border-gray-100">
          {[120, 100, 72, 80, 80, 80, 64].map((w, i) => (
            <div key={i} className="h-3 bg-gray-100 rounded" style={{ width: w }} />
          ))}
        </div>
        {/* Rows */}
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-gray-50">
            <div className="flex items-center gap-2.5 w-36">
              <div className="w-7 h-7 rounded-full bg-gray-100 shrink-0" />
              <div className="space-y-1.5">
                <div className="h-3 w-24 bg-gray-100 rounded" />
                <div className="h-2.5 w-28 bg-gray-50 rounded" />
              </div>
            </div>
            <div className="h-3 w-24 bg-gray-100 rounded" />
            <div className="h-5 w-18 bg-gray-100 rounded-full" />
            <div className="flex items-center gap-1.5">
              <div className="w-16 h-1.5 bg-gray-100 rounded-full" />
              <div className="h-3 w-5 bg-gray-100 rounded" />
            </div>
            <div className="h-5 w-20 bg-gray-100 rounded-full" />
            <div className="w-7 h-7 rounded-full bg-gray-100" />
            <div className="h-3 w-16 bg-gray-100 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}
