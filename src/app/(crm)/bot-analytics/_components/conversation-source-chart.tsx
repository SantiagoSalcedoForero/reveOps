'use client'

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  website_form: 'Formularios web',
  whatsapp_bot: 'Bot WhatsApp',
  landing_download: 'Descarga recurso',
  api: 'API',
  unknown: 'Desconocido',
}

const SOURCE_COLORS: Record<string, string> = {
  manual: '#7c3aed',
  website_form: '#2563eb',
  whatsapp_bot: '#10b981',
  landing_download: '#f59e0b',
  api: '#6b7280',
  unknown: '#d1d5db',
}

interface Props {
  sourceBreakdown: Record<string, number>
}

export function ConversationSourceChart({ sourceBreakdown }: Props) {
  const entries = Object.entries(sourceBreakdown).sort(([, a], [, b]) => b - a)
  const total = entries.reduce((s, [, v]) => s + v, 0)
  const max = entries[0]?.[1] ?? 1

  if (entries.length === 0) {
    return <p className="text-xs text-gray-500 py-4">Sin datos</p>
  }

  return (
    <div className="space-y-2.5">
      {entries.map(([source, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0
        const color = SOURCE_COLORS[source] ?? '#6b7280'
        return (
          <div key={source} className="flex items-center gap-2 text-xs">
            <span className="w-32 truncate text-gray-700 shrink-0 font-medium">
              {SOURCE_LABELS[source] ?? source}
            </span>
            <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${(count / max) * 100}%`, backgroundColor: color, opacity: 0.8 }}
              />
            </div>
            <span className="text-gray-700 shrink-0 w-20 text-right font-medium">
              {count} <span className="text-gray-500 font-normal">({pct}%)</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
