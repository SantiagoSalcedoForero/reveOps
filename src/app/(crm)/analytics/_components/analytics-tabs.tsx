'use client'

import { useState, useMemo } from 'react'
import { LifecycleCharts } from './lifecycle-charts'
import { LeadAcquisitionCharts } from './lead-acquisition-charts'
import { FunnelChart } from './funnel-chart'
import { FinancialCharts } from './financial-charts'
import { CacLtvCharts } from './cac-ltv-charts'
import { BotAnalytics } from './bot-analytics'
import { PeriodFilter, usePeriod, type PeriodPreset } from './period-filter'

const TABS = [
  { id: 'lifecycle',    label: 'Ciclo de vida',       defaultPeriod: 'fulltime' as PeriodPreset },
  { id: 'acquisition',  label: 'Adquisición de leads', defaultPeriod: 'this_year' as PeriodPreset },
  { id: 'funnel',       label: 'Funnel',              defaultPeriod: 'this_year' as PeriodPreset },
  { id: 'financial',    label: 'Financiero',           defaultPeriod: 'this_year' as PeriodPreset },
  { id: 'cac',          label: 'CAC / LTV',            defaultPeriod: 'this_year' as PeriodPreset },
  { id: 'bot',          label: 'Bot Analytics',         defaultPeriod: 'last30d' as PeriodPreset },
]

interface Props {
  initialTab?: string
  lifecycleData: any
  funnelData:    any
  financialData: any
  cacData:       any
  botData:       any
  allData:       any
}

export function AnalyticsTabs({ initialTab, lifecycleData, funnelData, financialData, cacData, botData, allData }: Props) {
  const validTab = TABS.some(t => t.id === initialTab) ? initialTab! : 'lifecycle'
  const [active, setActive] = useState(validTab)
  const activeTab = TABS.find(t => t.id === active)!

  const pf = usePeriod(activeTab.defaultPeriod)

  function switchTab(id: string) {
    setActive(id)
    const tab = TABS.find(t => t.id === id)!
    pf.setPreset(tab.defaultPeriod)
  }

  return (
    <div>
      {/* Tab bar */}
      <div className="flex gap-1 mb-3 border-b border-gray-200 overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => switchTab(t.id)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors
              ${active === t.id
                ? 'border-violet-600 text-violet-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Period filter per tab */}
      <div className="mb-4">
        <PeriodFilter
          preset={pf.preset}
          onPreset={pf.setPreset}
          customStart={pf.customStart}
          customEnd={pf.customEnd}
          onCustomStart={pf.setCustomStart}
          onCustomEnd={pf.setCustomEnd}
        />
      </div>

      {active === 'lifecycle'   && <LifecycleCharts  {...lifecycleData} period={pf.period} />}
      {active === 'acquisition' && <LeadAcquisitionCharts allData={allData} period={pf.period} />}
      {active === 'funnel'      && <FunnelChart       {...funnelData}    />}
      {active === 'financial'   && <FinancialCharts   {...financialData} />}
      {active === 'cac'         && <CacLtvCharts      {...cacData}       />}
      {active === 'bot'         && <BotAnalytics      {...botData}       />}
    </div>
  )
}
