'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateRoutingConfig } from '@/lib/admin/actions'

interface RoutingConfigData {
  mode: string
  max_days_ahead?: number | null
}

interface RoutingMember {
  profile_id: string
  is_active: boolean
}

interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  role: string | null
  scheduling_enabled: boolean | null
}

export function RoutingConfig({ config, members, profiles }: {
  config: RoutingConfigData | null
  members: RoutingMember[]
  profiles: Profile[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [mode, setMode] = useState(config?.mode ?? 'round_robin')
  const [maxDays, setMaxDays] = useState(String(config?.max_days_ahead ?? 30))
  const [selectedMembers, setSelectedMembers] = useState<string[]>(
    members.filter(m => m.is_active).map(m => m.profile_id)
  )
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleMember(id: string) {
    setSelectedMembers(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function handleSave() {
    startTransition(async () => {
      try {
        await updateRoutingConfig({
          mode,
          max_days_ahead: Number(maxDays) || 30,
          member_ids: selectedMembers,
        })
        setSaved(true)
        setError(null)
        setTimeout(() => setSaved(false), 2000)
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error')
      }
    })
  }

  const schedulableProfiles = profiles.filter(p => p.scheduling_enabled)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="mb-4">
        <p className="text-sm font-semibold text-gray-900">Enrutamiento</p>
        <p className="text-xs text-gray-400 mt-0.5">Asignación de reuniones del bot WhatsApp</p>
      </div>

      <div className="space-y-5">
        {/* Mode */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Modo de asignación</p>
          <div className="flex gap-2">
            <button onClick={() => setMode('round_robin')}
              className={`flex-1 py-2.5 text-xs rounded-xl border transition-colors ${
                mode === 'round_robin'
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
              }`}>
              <p className="font-semibold">Round-robin</p>
              <p className={`text-[10px] mt-0.5 ${mode === 'round_robin' ? 'text-violet-200' : 'text-gray-400'}`}>
                Turnos alternados
              </p>
            </button>
            <button onClick={() => setMode('fixed_group')}
              className={`flex-1 py-2.5 text-xs rounded-xl border transition-colors ${
                mode === 'fixed_group'
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
              }`}>
              <p className="font-semibold">Grupo fijo</p>
              <p className={`text-[10px] mt-0.5 ${mode === 'fixed_group' ? 'text-violet-200' : 'text-gray-400'}`}>
                Cualquier disponible
              </p>
            </button>
          </div>
        </div>

        {/* Max days ahead */}
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
            Días máximos de anticipación
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number" min="1" max="90"
              value={maxDays}
              onChange={e => setMaxDays(e.target.value)}
              className="w-24 text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500"
            />
            <span className="text-xs text-gray-400">días</span>
          </div>
        </div>

        {/* Members */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
            Miembros activos
          </p>
          {schedulableProfiles.length === 0 ? (
            <p className="text-xs text-gray-400">
              Ningún usuario tiene agendamiento habilitado. Actívalo en la sección de Equipo.
            </p>
          ) : (
            <div className="space-y-2">
              {schedulableProfiles.map(p => {
                const checked = selectedMembers.includes(p.id)
                const initials = p.full_name
                  ? p.full_name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase()
                  : '?'
                return (
                  <label key={p.id} className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(p.id)}
                      className="w-4 h-4 rounded accent-violet-600"
                    />
                    {p.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-[10px] font-semibold">
                        {initials}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-medium text-gray-700">{p.full_name ?? '(sin nombre)'}</p>
                      <p className="text-[10px] text-gray-400">{p.email}</p>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        {/* Save */}
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex items-center gap-2">
          <button onClick={handleSave} disabled={isPending}
            className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
            {isPending ? 'Guardando...' : 'Guardar configuración'}
          </button>
          {saved && <span className="text-xs text-violet-500">Guardado</span>}
        </div>
      </div>
    </div>
  )
}
