'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateProfileSettings } from '@/lib/admin/actions'
import { Shield, User } from 'lucide-react'
import { EditableAvatar } from '@/components/ui/editable-avatar'

interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  role: string | null
  scheduling_enabled: boolean | null
  scheduling_window_start: string | null
  scheduling_window_end: string | null
  scheduling_days: number[] | null
}

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

function ProfileRow({ profile }: { profile: Profile }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [expanded, setExpanded] = useState(false)
  const [role, setRole] = useState(profile.role ?? 'agent')
  const [schedulingEnabled, setSchedulingEnabled] = useState(profile.scheduling_enabled ?? false)
  const [windowStart, setWindowStart] = useState(profile.scheduling_window_start ?? '09:00')
  const [windowEnd, setWindowEnd] = useState(profile.scheduling_window_end ?? '18:00')
  const [days, setDays] = useState<number[]>(profile.scheduling_days ?? [1, 2, 3, 4, 5])
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleDay(d: number) {
    setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort())
  }

  function handleSave() {
    startTransition(async () => {
      try {
        await updateProfileSettings(profile.id, {
          role,
          scheduling_enabled: schedulingEnabled,
          scheduling_window_start: windowStart,
          scheduling_window_end: windowEnd,
          scheduling_days: days,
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

  const initials = profile.full_name
    ? profile.full_name.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()
    : '?'

  // Intentionally not used when EditableAvatar renders — kept for compile-time ref
  void initials

  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden">
      <div className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors">
        {/* Editable avatar — admin can change any user's photo */}
        <div className="shrink-0">
          <EditableAvatar
            entityType="profile"
            entityId={profile.id}
            name={profile.full_name ?? profile.email ?? 'Usuario'}
            imageUrl={profile.avatar_url}
            size="md"
          />
        </div>

        <button onClick={() => setExpanded(e => !e)} className="flex-1 min-w-0 text-left flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{profile.full_name ?? '(sin nombre)'}</p>
            <p className="text-xs text-gray-400 truncate">{profile.email}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              profile.role === 'admin' ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-600'
            }`}>
              {profile.role === 'admin' ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
              {profile.role ?? 'agent'}
            </span>
            <span className="text-gray-300 text-xs">{expanded ? '▲' : '▼'}</span>
          </div>
        </button>
      </div>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-gray-100 space-y-4">
          {/* Role */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Rol</p>
            <div className="flex gap-2">
              {['agent', 'admin'].map(r => (
                <button key={r} onClick={() => setRole(r)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    role === r
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-violet-300'
                  }`}>
                  {r === 'admin' ? 'Administrador' : 'Agente'}
                </button>
              ))}
            </div>
          </div>

          {/* Scheduling toggle */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Disponible para agendamiento</p>
              <button
                onClick={() => setSchedulingEnabled(v => !v)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  schedulingEnabled ? 'bg-violet-600' : 'bg-gray-200'
                }`}
              >
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  schedulingEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                }`} />
              </button>
            </div>

            {schedulingEnabled && (
              <div className="space-y-3 mt-3">
                {/* Time window */}
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Hora inicio</label>
                    <input type="time" value={windowStart} onChange={e => setWindowStart(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
                  </div>
                  <span className="text-gray-400 text-xs mt-4">–</span>
                  <div className="flex-1">
                    <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Hora fin</label>
                    <input type="time" value={windowEnd} onChange={e => setWindowEnd(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
                  </div>
                </div>

                {/* Days */}
                <div>
                  <label className="block text-[10px] font-medium text-gray-500 mb-1.5">Días disponibles</label>
                  <div className="flex gap-1.5 flex-wrap">
                    {DAYS.map((name, i) => (
                      <button key={i} onClick={() => toggleDay(i)}
                        className={`w-9 h-9 text-xs rounded-lg transition-colors ${
                          days.includes(i)
                            ? 'bg-violet-600 text-white'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}>
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save */}
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex items-center gap-2">
            <button onClick={handleSave} disabled={isPending}
              className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg">
              {isPending ? 'Guardando...' : 'Guardar cambios'}
            </button>
            {saved && <span className="text-xs text-violet-500">Guardado</span>}
          </div>
        </div>
      )}
    </div>
  )
}

export function TeamManager({ profiles }: { profiles: Profile[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="mb-4">
        <p className="text-sm font-semibold text-gray-900">Equipo</p>
        <p className="text-xs text-gray-400 mt-0.5">Roles y disponibilidad para agendamiento</p>
      </div>
      <div className="space-y-2">
        {profiles.length === 0 && (
          <p className="text-xs text-gray-400 py-4 text-center">Sin usuarios</p>
        )}
        {profiles.map(p => <ProfileRow key={p.id} profile={p} />)}
      </div>
    </div>
  )
}
