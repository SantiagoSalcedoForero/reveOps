'use client'

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import type { BotUsageDaily } from '@/lib/bot-api'

export function DailyCostChart({ data }: { data: BotUsageDaily[] }) {
  const chartData = [...data]
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map(d => ({
      day: new Date(d.day).toLocaleDateString('es-CO', { month: 'short', day: 'numeric' }),
      cost: Number(d.total_cost_usd),
      conversations: d.conversations,
    }))

  if (chartData.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-gray-500">
        Aún no hay datos suficientes. Los costos aparecerán aquí a medida que el bot reciba conversaciones.
      </div>
    )
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="day" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${v.toFixed(2)}`} />
          <Tooltip
            contentStyle={{ fontSize: 12 }}
            formatter={(value, name) => {
              const v = value == null ? 0 : Number(value)
              return name === 'cost'
                ? [`$${v.toFixed(4)}`, 'Costo USD']
                : [String(value ?? ''), 'Conversaciones']
            }}
          />
          <Area type="monotone" dataKey="cost" stroke="#10b981" strokeWidth={2} fill="url(#costGradient)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
