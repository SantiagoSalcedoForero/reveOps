'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateProfile } from '@/lib/users/actions'
import { Shield, User } from 'lucide-react'
import { EditableAvatar } from '@/components/ui/editable-avatar'

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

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
  created_at: string
}

export function ProfileForm({ profile, authEmail }: { profile: Profile | null; authEmail: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved]   = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [schedulingEnabled, setSchedulingEnabled] = useState(profile?.scheduling_enabled ?? false)
  const [windowStart, setWindowStart] = useState(profile?.scheduling_window_start ?? '09:00')
  const [windowEnd, setWindowEnd]     = useState(profile?.scheduling_window_end   ?? '18:00')
  const [days, setDays] = useState<number[]>(profile?.scheduling_days ?? [1, 2, 3, 4, 5])

  function toggleDay(d: number) {
    setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort())
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await updateProfile({
        full_name: fullName.trim() || undefined,
        scheduling_enabled: schedulingEnabled,
        scheduling_window_start: windowStart,
        scheduling_window_end: windowEnd,
        scheduling_days: days,
      })
      if (res.error) { setError(res.error); return }
      setSaved(true)
      setError(null)
      setTimeout(() => setSaved(false), 2000)
      router.refresh()
    })
  }

  const initials = (profile?.full_name ?? authEmail)
    .split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?'
  const memberSince = profile?.created_at
    ? new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date(profile.created_at))
    : null

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Avatar + identity card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
        {profile ? (
          <EditableAvatar
            entityType="profile"
            entityId={profile.id}
            name={profile.full_name ?? authEmail}
            imageUrl={profile.avatar_url}
            size="lg"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
            <span className="text-sm font-bold text-violet-600">{initials}</span>
          </div>
        )}
        <div>
          <p className="text-base font-bold text-gray-900">{profile?.full_name ?? <span className="text-gray-400">Sin nombre</span>}</p>
          <p className="text-xs text-gray-500">{authEmail}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              profile?.role === 'admin' ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-600'
            }`}>
              {profile?.role === 'admin' ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
              {profile?.role ?? 'agent'}
            </span>
            {memberSince && <span className="text-[10px] text-gray-400">Miembro desde {memberSince}</span>}
          </div>
        </div>
      </div>

      {/* Editable fields */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <p className="text-sm font-semibold text-gray-900">Información personal</p>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Nombre completo</label>
          <input
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            placeholder="Tu nombre completo"
            className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Correo electrónico</label>
          <input
            value={authEmail}
            disabled
            className="w-full text-sm px-3 py-2 border border-gray-100 rounded-lg bg-gray-50 text-gray-400 cursor-not-allowed"
          />
          <p className="text-[10px] text-gray-400 mt-0.5">El email se gestiona desde Supabase Auth</p>
        </div>
      </div>

      {/* Scheduling */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-900">Disponibilidad</p>
            <p className="text-xs text-gray-400 mt-0.5">Para agendamiento automático desde el bot</p>
          </div>
          <button type="button"
            onClick={() => setSchedulingEnabled(v => !v)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              schedulingEnabled ? 'bg-violet-600' : 'bg-gray-200'
            }`}
          >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              schedulingEnabled ? 'translate-x-[18px]' : 'translate-x-0.5'
            }`} />
          </button>
        </div>

        {schedulingEnabled && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Hora inicio</label>
                <input type="time" value={windowStart} onChange={e => setWindowStart(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
              </div>
              <span className="text-gray-400 text-xs mt-4">–</span>
              <div className="flex-1">
                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Hora fin</label>
                <input type="time" value={windowEnd} onChange={e => setWindowEnd(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-medium text-gray-500 mb-1.5">Días disponibles</label>
              <div className="flex gap-1.5 flex-wrap">
                {DAYS.map((name, i) => (
                  <button key={i} type="button" onClick={() => toggleDay(i)}
                    className={`w-9 h-9 text-xs rounded-lg transition-colors ${
                      days.includes(i) ? 'bg-violet-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}>
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
          {isPending ? 'Guardando...' : 'Guardar cambios'}
        </button>
        {saved && <span className="text-sm text-violet-500 font-medium">✓ Guardado</span>}
      </div>
    </form>
  )
}
