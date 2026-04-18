import { createAdminClient } from '@/lib/supabase/admin'

const FALLBACK_RATE = 4200 // Fallback if API fails

/**
 * Fetches today's USD→COP exchange rate.
 * First checks the DB cache, then fetches from API if stale.
 */
export async function getExchangeRate(): Promise<number> {
  let client: ReturnType<typeof createAdminClient>
  try { client = createAdminClient() } catch { return FALLBACK_RATE }

  const today = new Date().toISOString().slice(0, 10)

  // Check cache
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: cached } = await (client.from('exchange_rates') as any)
    .select('usd_to_cop')
    .eq('date', today)
    .single()

  if (cached?.usd_to_cop) return Number(cached.usd_to_cop)

  // Fetch from free API (exchangerate-api.com)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 3600 } })
    if (!res.ok) throw new Error('API error')
    const json = await res.json()
    const rate = json.rates?.COP
    if (!rate || typeof rate !== 'number') throw new Error('No COP rate')

    // Cache in DB
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (client.from('exchange_rates') as any).upsert({
      date: today,
      usd_to_cop: rate,
      source: 'open.er-api.com',
      fetched_at: new Date().toISOString(),
    }, { onConflict: 'date' })

    return rate
  } catch {
    // Try latest from DB
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: latest } = await (client.from('exchange_rates') as any)
      .select('usd_to_cop')
      .order('date', { ascending: false })
      .limit(1)
      .single()

    return latest?.usd_to_cop ? Number(latest.usd_to_cop) : FALLBACK_RATE
  }
}

/**
 * Convert between currencies using a given rate.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: 'COP' | 'USD',
  rate: number,
): { cop: number; usd: number } {
  if (fromCurrency === 'USD') {
    return { usd: amount, cop: Math.round(amount * rate) }
  }
  return { cop: amount, usd: Math.round((amount / rate) * 100) / 100 }
}
