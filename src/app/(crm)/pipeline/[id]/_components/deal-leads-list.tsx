'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { searchEntities } from '@/lib/tasks/queries'
import { Plus, X, Search, Users, UserCheck } from 'lucide-react'

type LinkedEntity = { junctionId: string; entityId: string; type: 'lead' | 'contact'; name: string; email: string | null; createdAt: string }

export function DealLeadsList({ dealId }: { dealId: string }) {
  const router = useRouter()
  const supabase = createClient()
  const [entities, setEntities] = useState<LinkedEntity[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [addType, setAddType] = useState<'lead' | 'contact'>('lead')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<{ id: string; name: string; email?: string | null }[]>([])
  const [isPending, startTransition] = useTransition()

  function loadAll() {
    Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_leads') as any)
        .select('id, lead_id, lead:leads!lead_id(first_name, last_name, email, created_at)')
        .eq('deal_id', dealId),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase.from('deal_contacts') as any)
        .select('id, contact_id, contact:contacts!contact_id(first_name, last_name, email, created_at)')
        .eq('deal_id', dealId),
    ]).then(([lr, cr]) => {
      const leads: LinkedEntity[] = ((lr.data ?? []) as any[]).map(r => ({
        junctionId: r.id, entityId: r.lead_id, type: 'lead' as const,
        name: [r.lead?.first_name, r.lead?.last_name].filter(Boolean).join(' ') || r.lead?.email || 'Lead',
        email: r.lead?.email ?? null, createdAt: r.lead?.created_at ?? '',
      }))
      const contacts: LinkedEntity[] = ((cr.data ?? []) as any[]).map(r => ({
        junctionId: r.id, entityId: r.contact_id, type: 'contact' as const,
        name: [r.contact?.first_name, r.contact?.last_name].filter(Boolean).join(' ') || r.contact?.email || 'Contacto',
        email: r.contact?.email ?? null, createdAt: r.contact?.created_at ?? '',
      }))
      setEntities([...leads, ...contacts].sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
    })
  }

  useEffect(() => { loadAll() }, [dealId])

  useEffect(() => {
    if (!showAdd || query.length < 2) { setResults([]); return }
    const existing = new Set(entities.map(e => e.entityId))
    const t = setTimeout(async () => {
      const res = await searchEntities(addType, query)
      setResults(res.filter(r => !existing.has(r.id)))
    }, 300)
    return () => clearTimeout(t)
  }, [query, showAdd, addType, entities])

  function addEntity(entityId: string) {
    const table = addType === 'lead' ? 'deal_leads' : 'deal_contacts'
    const col = addType === 'lead' ? 'lead_id' : 'contact_id'
    startTransition(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from(table) as any).insert({ deal_id: dealId, [col]: entityId })
      setShowAdd(false); setQuery(''); setResults([])
      loadAll()
      router.refresh()
    })
  }

  function removeEntity(e: LinkedEntity) {
    const table = e.type === 'lead' ? 'deal_leads' : 'deal_contacts'
    startTransition(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase.from(table) as any).delete().eq('id', e.junctionId)
      setEntities(prev => prev.filter(x => x.junctionId !== e.junctionId))
      router.refresh()
    })
  }

  const leadCount = entities.filter(e => e.type === 'lead').length
  const contactCount = entities.filter(e => e.type === 'contact').length

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide inline-flex items-center gap-1">
          <Users className="w-3 h-3" /> Leads ({leadCount}) · Contactos ({contactCount})
        </p>
        <button onClick={() => setShowAdd(s => !s)}
          className="text-[10px] font-medium text-violet-600 hover:text-violet-700 inline-flex items-center gap-0.5">
          <Plus className="w-3 h-3" /> Agregar
        </button>
      </div>

      {entities.length > 0 && (
        <ul className="space-y-1.5 mb-2">
          {entities.map(e => (
            <li key={e.junctionId} className="flex items-center gap-2 text-xs">
              {e.type === 'lead'
                ? <Users className="w-3 h-3 text-blue-500 shrink-0" />
                : <UserCheck className="w-3 h-3 text-violet-500 shrink-0" />}
              <Link href={e.type === 'lead' ? `/leads/${e.entityId}` : `/contacts/${e.entityId}`}
                className="text-violet-600 hover:underline truncate flex-1">
                {e.name}
              </Link>
              <span className="text-[9px] text-gray-400 shrink-0">{e.type === 'lead' ? 'Lead' : 'Contacto'}</span>
              <button onClick={() => removeEntity(e)} disabled={isPending}
                className="text-gray-300 hover:text-red-500 shrink-0">
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {showAdd && (
        <div className="space-y-2">
          <div className="flex gap-1">
            <button onClick={() => { setAddType('lead'); setQuery(''); setResults([]) }}
              className={`px-2 py-0.5 text-[10px] rounded-full border ${addType === 'lead' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'text-gray-500 border-gray-200'}`}>
              Lead
            </button>
            <button onClick={() => { setAddType('contact'); setQuery(''); setResults([]) }}
              className={`px-2 py-0.5 text-[10px] rounded-full border ${addType === 'contact' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'text-gray-500 border-gray-200'}`}>
              Contacto
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-300" />
            <input autoFocus value={query} onChange={e => setQuery(e.target.value)}
              placeholder={`Buscar ${addType}...`}
              className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
            {results.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                {results.map(r => (
                  <button key={r.id} onClick={() => addEntity(r.id)} disabled={isPending}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50">
                    <span className="font-medium text-gray-700">{r.name}</span>
                    {r.email && <span className="text-gray-400 ml-1.5">· {r.email}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
