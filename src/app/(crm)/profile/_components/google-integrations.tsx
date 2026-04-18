'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Mail, Calendar, RefreshCw, Check, XCircle } from 'lucide-react'

export function GoogleIntegrations({ googleConnected }: { googleConnected: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [syncResult, setSyncResult] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  async function handleSync() {
    setSyncResult(null); setSyncError(null)
    startTransition(async () => {
      try {
        const res = await fetch('/api/gmail/sync', { method: 'POST' })
        const json = await res.json()
        if (!res.ok) { setSyncError(json.error ?? 'Error'); return }
        setSyncResult(`${json.synced} hilos procesados`)
        router.refresh()
      } catch (e) {
        setSyncError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  function reAuthorize() {
    window.location.href = '/login?reauth=google&redirectTo=/profile'
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
      <div>
        <p className="text-sm font-semibold text-gray-900">Integraciones de Google</p>
        <p className="text-xs text-gray-400 mt-0.5">Conecta Gmail y Google Calendar para sincronizar emails y agendar reuniones</p>
      </div>

      <div className="flex items-center justify-between py-2 border-t border-gray-50">
        <div className="flex items-center gap-3">
          <Calendar className="w-4 h-4 text-violet-500" />
          <div>
            <p className="text-xs font-medium text-gray-800">Google Calendar</p>
            <p className="text-[10px] text-gray-400">Reuniones con Google Meet automático</p>
          </div>
        </div>
        {googleConnected ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
            <Check className="w-2.5 h-2.5" />
            Conectado
          </span>
        ) : (
          <button onClick={reAuthorize} className="text-[10px] text-violet-600 hover:underline">Conectar</button>
        )}
      </div>

      <div className="flex items-center justify-between py-2 border-t border-gray-50">
        <div className="flex items-center gap-3">
          <Mail className="w-4 h-4 text-blue-500" />
          <div>
            <p className="text-xs font-medium text-gray-800">Gmail</p>
            <p className="text-[10px] text-gray-400">Captura de emails vinculados a leads y contactos</p>
          </div>
        </div>
        {googleConnected ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
            <Check className="w-2.5 h-2.5" />
            Conectado
          </span>
        ) : (
          <button onClick={reAuthorize} className="text-[10px] text-violet-600 hover:underline">Conectar</button>
        )}
      </div>

      <div className="pt-3 border-t border-gray-50 flex items-center gap-3 flex-wrap">
        <button onClick={handleSync} disabled={isPending || !googleConnected}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
          {isPending ? 'Sincronizando...' : 'Sincronizar emails ahora'}
        </button>
        {syncResult && <span className="text-[10px] text-green-600 inline-flex items-center gap-1"><Check className="w-3 h-3" />{syncResult}</span>}
        {syncError && <span className="text-[10px] text-red-500 inline-flex items-center gap-1"><XCircle className="w-3 h-3" />{syncError}</span>}
        {googleConnected && (
          <button onClick={reAuthorize} className="text-[10px] text-violet-600 hover:underline ml-auto">
            Re-autorizar permisos
          </button>
        )}
      </div>
    </div>
  )
}
