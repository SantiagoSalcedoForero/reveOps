'use client'

import { useState } from 'react'
import { CEOChat } from './ceo-chat'
import { WeeklyReport } from './weekly-report'

export function CEOAgentTab() {
  const [view, setView] = useState<'chat' | 'report'>('chat')

  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1.5 px-5 pt-3">
        <button onClick={() => setView('chat')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            view === 'chat' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
          }`}>Chat</button>
        <button onClick={() => setView('report')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            view === 'report' ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
          }`}>Reporte semanal</button>
      </div>
      <div className="flex-1 overflow-hidden">
        {view === 'chat' && <CEOChat />}
        {view === 'report' && <WeeklyReport />}
      </div>
    </div>
  )
}
