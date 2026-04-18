'use client'

import { BotAnalyticsView } from '@/app/(crm)/bot-analytics/_components/bot-analytics-view'
import type { BotUsageSummary, BotUsageDaily } from '@/lib/bot-api'

interface CrmStats {
  totalLeadsFromBot: number
  botScheduledMeetings: number
  totalDemosScheduled: number
  sourceBreakdown: Record<string, number>
  avgSatisfaction: number | null
  avgQualifiedScore: number | null
}

interface Props {
  summary: BotUsageSummary | null
  daily: BotUsageDaily[]
  error: string | null
  crmStats: CrmStats
}

export function BotAnalytics({ summary, daily, error, crmStats }: Props) {
  return (
    <BotAnalyticsView
      botSummary={summary}
      botDaily={daily}
      botError={error}
      crmStats={crmStats}
    />
  )
}
