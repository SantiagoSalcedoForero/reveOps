'use client'

import { useState } from 'react'
import { Bot, Search } from 'lucide-react'
import { CEOAgentTab } from './ceo-agent-tab'
import { CtrOptimizerTab } from './ctr-optimizer-tab'

const AGENTS = [
  { id: 'ceo', label: 'CEO Agent', icon: Bot, description: 'Métricas del negocio en tiempo real' },
  { id: 'ctr', label: 'CTR Optimizer', icon: Search, description: 'Oportunidades SEO de Search Console' },
] as const

type AgentId = (typeof AGENTS)[number]['id']

interface Props {
  isAdmin: boolean
}

export function CEOView({ isAdmin }: Props) {
  const [activeAgent, setActiveAgent] = useState<AgentId>('ceo')

  return (
    <div className="h-full flex flex-col">
      {/* Agent tabs */}
      <div className="flex gap-1 px-5 pt-3 border-b border-gray-200 overflow-x-auto">
        {AGENTS.map(a => (
          <button
            key={a.id}
            onClick={() => setActiveAgent(a.id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeAgent === a.id
                ? 'border-violet-600 text-violet-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <a.icon className="w-3.5 h-3.5" />
            {a.label}
          </button>
        ))}
      </div>

      {/* Active agent */}
      <div className="flex-1 overflow-hidden">
        {activeAgent === 'ceo' && <CEOAgentTab />}
        {activeAgent === 'ctr' && <CtrOptimizerTab />}
      </div>
    </div>
  )
}
