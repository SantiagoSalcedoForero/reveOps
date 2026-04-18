'use client'

import { useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw, Trash2, Building2, Users, UserCheck, DollarSign } from 'lucide-react'
import { restoreEntity, permanentDeleteFromRecycleBin } from '@/lib/recycle/actions'
import { formatDateTime } from '@/lib/utils/time'

interface TrashItem {
  id: string
  entity_type: string
  entity_id: string
  entity_name: string | null
  deleted_at: string
  cascade_ids: Record<string, string[]> | null
}

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  lead: Users,
  contact: UserCheck,
  company: Building2,
  deal: DollarSign,
}

const TYPE_LABELS: Record<string, string> = {
  lead: 'Lead',
  contact: 'Contacto',
  company: 'Empresa',
  deal: 'Trato',
}

const TYPE_COLORS: Record<string, string> = {
  lead: 'bg-blue-50 text-blue-600',
  contact: 'bg-violet-50 text-violet-600',
  company: 'bg-amber-50 text-amber-600',
  deal: 'bg-green-50 text-green-600',
}

export function TrashView({ items }: { items: TrashItem[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState<string | null>(null)

  function handleRestore(id: string) {
    setBusyId(id)
    startTransition(async () => {
      await restoreEntity(id)
      setBusyId(null)
      router.refresh()
    })
  }

  function handlePermanentDelete(id: string, name: string) {
    if (!confirm(`¿Eliminar "${name}" permanentemente? Esta acción no se puede deshacer.`)) return
    setBusyId(id)
    startTransition(async () => {
      await permanentDeleteFromRecycleBin(id)
      setBusyId(null)
      router.refresh()
    })
  }

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-10 text-center">
        <Trash2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-400">Papelera vacía</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/50">
            <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Tipo</th>
            <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Nombre</th>
            <th className="px-4 py-3 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Eliminado</th>
            <th className="px-4 py-3 text-right text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => {
            const Icon = TYPE_ICONS[item.entity_type] ?? Trash2
            const cascadeCount = (item.cascade_ids?.contacts?.length ?? 0) + (item.cascade_ids?.deals?.length ?? 0)
            return (
              <tr key={item.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${TYPE_COLORS[item.entity_type] ?? 'bg-gray-50 text-gray-600'}`}>
                    <Icon className="w-3 h-3" />
                    {TYPE_LABELS[item.entity_type] ?? item.entity_type}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-800">{item.entity_name ?? item.entity_id}</p>
                  {cascadeCount > 0 && (
                    <p className="text-[9px] text-gray-400 mt-0.5">+ {cascadeCount} elementos en cascada</p>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {formatDateTime(item.deleted_at)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 justify-end">
                    <button onClick={() => handleRestore(item.id)}
                      disabled={isPending && busyId === item.id}
                      title="Restaurar"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-violet-600 hover:bg-violet-50 border border-violet-200 rounded-lg transition-colors disabled:opacity-40">
                      <RotateCcw className="w-3 h-3" />
                      Restaurar
                    </button>
                    <button onClick={() => handlePermanentDelete(item.id, item.entity_name ?? '')}
                      disabled={isPending && busyId === item.id}
                      title="Eliminar permanentemente"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-red-500 hover:bg-red-50 border border-red-200 rounded-lg transition-colors disabled:opacity-40">
                      <Trash2 className="w-3 h-3" />
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
