import { redirect } from 'next/navigation'

export default function BotAnalyticsPage() {
  redirect('/analytics?tab=bot')
}
