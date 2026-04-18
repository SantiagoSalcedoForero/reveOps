'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { DeleteEntityModal } from './delete-entity-modal'
import type { EntityType } from '@/lib/recycle/actions'

interface Props {
  entityType: EntityType
  entityId: string
  entityName: string
  redirectTo?: string
  allowCascade?: boolean
  variant?: 'button' | 'icon'
  label?: string
}

export function DeleteEntityButton({
  entityType, entityId, entityName, redirectTo, allowCascade,
  variant = 'button', label = 'Eliminar',
}: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {variant === 'button' ? (
        <button type="button" onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-500 hover:text-red-600 hover:bg-red-50 border border-red-200 rounded-lg transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
          {label}
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)}
          title={label}
          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}

      {open && (
        <DeleteEntityModal
          entityType={entityType}
          entityId={entityId}
          entityName={entityName}
          redirectTo={redirectTo}
          allowCascade={allowCascade}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
