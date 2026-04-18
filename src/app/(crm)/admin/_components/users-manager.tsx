'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { inviteUser } from '@/lib/users/actions'
import { Shield, User, Mail, Clock, CheckCircle, Send } from 'lucide-react'

interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  role: string | null
  scheduling_enabled: boolean | null
  created_at: string
}

interface AuthUser {
  id: string
  email: string
  last_sign_in_at: string | null
  created_at: string
}

function Avatar({ name, url, size = 'md' }: { name: string; url: string | null; size?: 'sm' | 'md' }) {
  const initials = name.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()
  const cls = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs'
  if (url) return <img src={url} alt={name} className={`${cls} rounded-full object-cover shrink-0`} />
  return (
    <div className={`${cls} rounded-full bg-violet-100 flex items-center justify-center font-semibold text-violet-600 shrink-0`}>
      {initials || '?'}
    </div>
  )
}

function UserRow({ profile, authUser, isCurrentUser }: {
  profile: Profile
  authUser: AuthUser | undefined
  isCurrentUser: boolean
}) {
  const isVerifty = profile.email?.endsWith('@verifty.co') || profile.email?.endsWith('@verfity.com') || profile.email?.includes('verifty')
  const lastSeen = authUser?.last_sign_in_at
    ? new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'America/Bogota' }).format(new Date(authUser.last_sign_in_at))
    : null

  return (
    <tr className={`border-b border-gray-50 last:border-0 ${isCurrentUser ? 'bg-violet-50/40' : ''}`}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={profile.full_name ?? profile.email ?? '?'} url={profile.avatar_url} />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-gray-800">
                {profile.full_name ?? <span className="text-gray-400">(sin nombre)</span>}
              </p>
              {isCurrentUser && (
                <span className="text-[9px] font-semibold px-1.5 py-0.5 bg-violet-100 text-violet-600 rounded-full">Tú</span>
              )}
            </div>
            <p className="text-[10px] text-gray-400">{profile.email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
          profile.role === 'admin'
            ? 'bg-violet-100 text-violet-700'
            : 'bg-gray-100 text-gray-600'
        }`}>
          {profile.role === 'admin' ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
          {profile.role ?? 'agent'}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
          isVerifty ? 'bg-blue-50 text-blue-600' : 'bg-gray-50 text-gray-500'
        }`}>
          {isVerifty ? 'Verifty' : 'Externo'}
        </span>
      </td>
      <td className="px-4 py-3">
        {lastSeen ? (
          <span className="flex items-center gap-1 text-[10px] text-gray-500">
            <Clock className="w-3 h-3" />{lastSeen}
          </span>
        ) : (
          <span className="text-[10px] text-gray-300">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1">
          {profile.scheduling_enabled && (
            <span title="Disponible para agendamiento"><CheckCircle className="w-3.5 h-3.5 text-green-500" /></span>
          )}
        </div>
      </td>
    </tr>
  )
}

function InviteForm() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setResult(null)
    startTransition(async () => {
      const res = await inviteUser(email.trim())
      if (res.error) {
        setResult({ ok: false, msg: res.error })
      } else {
        setResult({ ok: true, msg: `Invitación enviada a ${email}` })
        setEmail('')
        router.refresh()
      }
    })
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 mb-5">
      <p className="text-sm font-semibold text-gray-900 mb-1">Invitar usuario</p>
      <p className="text-xs text-gray-400 mb-4">
        El usuario recibirá un correo con un enlace para activar su cuenta en el CRM.
      </p>
      <form onSubmit={handleSubmit} className="flex gap-3">
        <div className="flex-1 relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="correo@empresa.com"
            className="w-full text-sm pl-9 pr-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-500"
          />
        </div>
        <button type="submit" disabled={isPending || !email.trim()}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50 rounded-lg transition-colors">
          <Send className="w-3.5 h-3.5" />
          {isPending ? 'Enviando...' : 'Invitar'}
        </button>
      </form>
      {result && (
        <p className={`mt-2.5 text-xs font-medium ${result.ok ? 'text-green-600' : 'text-red-500'}`}>
          {result.ok ? '✓ ' : ''}{result.msg}
        </p>
      )}
    </div>
  )
}

export function UsersManager({ profiles, authUsers, currentUserId, isAdmin }: {
  profiles: Profile[]
  authUsers: AuthUser[]
  currentUserId: string
  isAdmin: boolean
}) {
  const authMap = Object.fromEntries(authUsers.map(u => [u.id, u]))

  // Pending invites: auth users with no profile yet
  const profileIds = new Set(profiles.map(p => p.id))
  const pendingInvites = authUsers.filter(u => !profileIds.has(u.id))

  return (
    <div>
      {isAdmin && <InviteForm />}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-700">
            Miembros activos
            <span className="ml-2 text-gray-400 font-normal">{profiles.length}</span>
          </p>
        </div>
        {profiles.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-gray-400">Sin usuarios registrados</p>
            <p className="text-xs text-gray-300 mt-1">Los usuarios aparecerán aquí una vez que inicien sesión</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/50">
                  {['Usuario', 'Rol', 'Tipo', 'Último acceso', 'Agend.'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profiles.map(p => (
                  <UserRow
                    key={p.id}
                    profile={p}
                    authUser={authMap[p.id]}
                    isCurrentUser={p.id === currentUserId}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pendingInvites.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mt-4">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-700">
              Invitaciones pendientes
              <span className="ml-2 text-gray-400 font-normal">{pendingInvites.length}</span>
            </p>
          </div>
          <div className="divide-y divide-gray-50">
            {pendingInvites.map(u => (
              <div key={u.id} className="px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-gray-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-600">{u.email}</p>
                  <p className="text-[10px] text-gray-400">
                    Invitado {new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'America/Bogota' }).format(new Date(u.created_at))} · Sin activar
                  </p>
                </div>
                <span className="ml-auto text-[10px] font-medium px-2 py-0.5 bg-amber-50 text-amber-600 rounded-full">Pendiente</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
