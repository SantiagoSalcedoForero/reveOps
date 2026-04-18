'use client'

import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, X } from 'lucide-react'
import { deleteEntity, type EntityType } from '@/lib/recycle/actions'

interface Props {
  entityType: EntityType
  entityId: string
  entityName: string
  redirectTo?: string
  allowCascade?: boolean  // true for companies
  onClose: () => void
}

const ENTITY_LABELS: Record<EntityType, string> = {
  lead: 'lead',
  contact: 'contacto',
  company: 'empresa',
  deal: 'trato',
}

export function DeleteEntityModal({ entityType, entityId, entityName, redirectTo, allowCascade, onClose }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [typed, setTyped] = useState('')
  const [hardDelete, setHardDelete] = useState(false)
  const [cascade, setCascade] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const nameMatches = typed.trim().toLowerCase() === entityName.trim().toLowerCase()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nameMatches) return

    startTransition(async () => {
      const result = await deleteEntity(entityType, entityId, { hardDelete, cascade })
      if (result.error) {
        setError(result.error)
        return
      }
      onClose()
      if (redirectTo) router.push(redirectTo)
      else router.refresh()
    })
  }

  return (
    <div
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose() }}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-red-500" />
            </div>
            <h2 className="text-sm font-bold text-gray-900">Eliminar {ENTITY_LABELS[entityType]}</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-gray-600 mb-4">
          Esta acción {hardDelete ? 'es permanente y no se puede deshacer' : 'enviará el elemento a la papelera (puedes recuperarlo luego)'}.
          {allowCascade && cascade && <span className="block mt-1 text-red-600 font-medium">También se eliminarán todos los contactos y tratos asociados.</span>}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Switch: hard delete */}
          <label className="flex items-center justify-between gap-3 px-3 py-2.5 bg-gray-50 rounded-lg cursor-pointer">
            <div>
              <p className="text-xs font-medium text-gray-800">Borrado definitivo</p>
              <p className="text-[10px] text-gray-500">No se puede recuperar</p>
            </div>
            <button type="button"
              onClick={() => setHardDelete(v => !v)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                hardDelete ? 'bg-red-500' : 'bg-gray-300'
              }`}
            >
              <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                hardDelete ? 'translate-x-[18px]' : 'translate-x-0.5'
              }`} />
            </button>
          </label>

          {/* Switch: cascade (only for companies) */}
          {allowCascade && (
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 bg-gray-50 rounded-lg cursor-pointer">
              <div>
                <p className="text-xs font-medium text-gray-800">Eliminar en cascada</p>
                <p className="text-[10px] text-gray-500">También borra contactos y tratos de esta empresa</p>
              </div>
              <button type="button"
                onClick={() => setCascade(v => !v)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  cascade ? 'bg-red-500' : 'bg-gray-300'
                }`}
              >
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  cascade ? 'translate-x-[18px]' : 'translate-x-0.5'
                }`} />
              </button>
            </label>
          )}

          {/* Name confirmation */}
          <div>
            <label className="block text-xs text-gray-600 mb-1.5">
              Para confirmar, escribe el nombre: <span className="font-bold text-gray-900">{entityName}</span>
            </label>
            <input
              value={typed}
              onChange={e => setTyped(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-red-400 text-gray-900 placeholder:text-gray-400"
              placeholder={entityName}
              autoFocus
            />
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={!nameMatches || isPending}
              className="flex-1 py-2 text-xs font-medium text-white bg-red-500 hover:bg-red-600 disabled:opacity-40 rounded-lg transition-colors">
              {isPending ? 'Eliminando...' : hardDelete ? 'Eliminar definitivamente' : 'Enviar a papelera'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
