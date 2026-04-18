'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  LayoutDashboard, Users, UserCheck, Building2, KanbanSquare,
  BarChart3, Settings, Brain, Menu, X, LogOut, Trophy, Calendar, ListTodo,
  MessageCircle,
} from 'lucide-react'
import { signOut } from '@/lib/auth/actions'

const NAV_ITEMS = [
  { href: '/dashboard',  label: 'Dashboard',  icon: LayoutDashboard },
  { href: '/leads',      label: 'Leads',       icon: Users },
  { href: '/contacts',   label: 'Contactos',   icon: UserCheck },
  { href: '/companies',  label: 'Empresas',    icon: Building2 },
  { href: '/pipeline',   label: 'Pipeline',    icon: KanbanSquare },
  { href: '/chats',      label: 'Chats',       icon: MessageCircle },
  { href: '/analytics',  label: 'Analytics',   icon: BarChart3 },
  { href: '/competitors', label: 'Competencia', icon: Trophy },
  { href: '/admin',      label: 'Admin',       icon: Settings },
]

export interface SidebarUser {
  full_name: string
  email: string
  avatar_url: string | null
}

function NavItem({
  href, label, icon: Icon, active, badge,
}: {
  href: string; label: string; icon: React.ComponentType<{ className?: string }>; active: boolean
  badge?: number
}) {
  return (
    <Link
      href={href}
      title={label}
      className={`relative flex flex-col items-center gap-1 px-1.5 py-2 rounded-xl transition-colors w-full ${
        active
          ? 'bg-violet-50 text-violet-600'
          : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
      }`}
    >
      <div className="relative">
        <Icon className="w-[18px] h-[18px] shrink-0" />
        {badge && badge > 0 ? (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold leading-none flex items-center justify-center">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </div>
      <span className="text-[10px] font-medium leading-tight tracking-tight text-center">{label}</span>
    </Link>
  )
}

function UserHoverCard({ user }: { user: SidebarUser }) {
  const initials = user.full_name
    .split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="absolute left-full bottom-0 ml-2 w-64 bg-white rounded-xl border border-gray-200 shadow-lg p-4 z-50
      opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 pointer-events-none">
      <div className="flex items-center gap-3">
        {user.avatar_url ? (
          <div className="w-12 h-12 rounded-full overflow-hidden shrink-0">
            <Image src={user.avatar_url} alt={user.full_name} width={48} height={48} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
            <span className="text-sm font-bold text-violet-600">{initials}</span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 truncate">{user.full_name}</p>
          <p className="text-xs text-gray-500 truncate">{user.email}</p>
        </div>
      </div>
      <div className="border-t border-gray-100 mt-3 pt-2">
        <p className="text-[10px] text-gray-400">Clic para ver tu perfil</p>
      </div>
    </div>
  )
}

function SidebarPanel({ pathname, user, pendingTasks, waitingChats }: { pathname: string; user: SidebarUser; pendingTasks: number; waitingChats: number }) {
  const initials = user.full_name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="flex flex-col h-full w-[85px] bg-white border-r border-gray-200">

      {/* Logo */}
      <div className="flex items-center justify-center h-12 border-b border-gray-100 shrink-0">
        <Image
          src="https://mrkfhifngcuqcydkwjzu.supabase.co/storage/v1/object/public/logos/icono-sin-fondo.png"
          alt="Verifty"
          width={28}
          height={28}
          className="object-contain"
        />
      </div>

      {/* Nav items */}
      <nav className="flex-1 flex flex-col items-center gap-0.5 px-2 py-2 overflow-y-auto">
        {NAV_ITEMS.map(({ href, label, icon }) => (
          <NavItem
            key={href}
            href={href}
            label={label}
            icon={icon}
            active={pathname === href || pathname.startsWith(href + '/')}
            badge={href === '/chats' ? waitingChats : undefined}
          />
        ))}

        <div className="w-full border-t border-gray-100 my-1" />

        <NavItem
          href="/ceo"
          label="Agente"
          icon={Brain}
          active={pathname === '/ceo' || pathname.startsWith('/ceo/')}
        />
      </nav>

      {/* Calendar + Tasks shortcuts — sit right above user block */}
      <div className="px-2 pb-1 shrink-0 space-y-0.5">
        <NavItem
          href="/calendar"
          label="Calendario"
          icon={Calendar}
          active={pathname === '/calendar' || pathname.startsWith('/calendar/')}
        />
        <NavItem
          href="/tasks"
          label="Tareas"
          icon={ListTodo}
          active={pathname === '/tasks' || pathname.startsWith('/tasks/')}
          badge={pendingTasks}
        />
      </div>

      {/* User avatar → profile + sign out */}
      <div className="px-2 py-3 border-t border-gray-100 shrink-0 flex flex-col items-center gap-1.5">
        {/* Avatar with hover card */}
        <div className="relative group w-full">
          <Link
            href="/profile"
            className={`flex flex-col items-center gap-1 w-full py-1.5 rounded-xl transition-colors ${
              pathname === '/profile' ? 'bg-violet-50 text-violet-600' : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
            }`}
          >
            {user.avatar_url ? (
              <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                <Image src={user.avatar_url} alt={user.full_name} width={32} height={32} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center">
                <span className="text-[11px] font-bold text-violet-600">{initials}</span>
              </div>
            )}
            <span className="text-[9px] font-medium leading-none truncate max-w-full px-0.5">
              {user.full_name.split(' ')[0]}
            </span>
          </Link>
          <UserHoverCard user={user} />
        </div>

        {/* Sign out — bigger, more prominent */}
        <form action={signOut} className="w-full">
          <button type="submit"
            className="flex items-center justify-center gap-1 w-full py-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors text-[10px] font-medium">
            <LogOut className="w-4 h-4" />
            <span>Salir</span>
          </button>
        </form>
      </div>
    </div>
  )
}

export default function Sidebar({ user, pendingTasks = 0, waitingChats = 0 }: { user: SidebarUser; pendingTasks?: number; waitingChats?: number }) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-3 left-3 z-40 p-1.5 rounded-lg bg-white border border-gray-200 text-gray-500 shadow-sm"
        aria-label="Abrir menú"
      >
        <Menu className="w-4 h-4" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col h-screen sticky top-0 shrink-0">
        <SidebarPanel pathname={pathname} user={user} pendingTasks={pendingTasks} waitingChats={waitingChats} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 md:hidden flex flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-[-40px] p-1.5 rounded-lg bg-white border border-gray-200 text-gray-500 shadow-sm"
              aria-label="Cerrar menú"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarPanel pathname={pathname} user={user} pendingTasks={pendingTasks} waitingChats={waitingChats} />
          </aside>
        </>
      )}
    </>
  )
}
