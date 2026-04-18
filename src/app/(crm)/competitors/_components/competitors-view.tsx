'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Globe, Trash2, Pencil, X, Trophy } from 'lucide-react'
import { createCompetitor, updateCompetitor, deleteCompetitor } from '@/lib/competitors/actions'
import { SPECIALTIES, type Competitor } from '@/lib/competitors/types'

const SPECIALTY_COLORS: Record<string, string> = {
  'SST': 'bg-red-50 text-red-600',
  'Sistemas de gestión': 'bg-blue-50 text-blue-600',
  'Recursos humanos': 'bg-violet-50 text-violet-600',
  'Nómina': 'bg-green-50 text-green-600',
  'ERP': 'bg-amber-50 text-amber-600',
  'Software contable': 'bg-teal-50 text-teal-600',
  'Capacitación': 'bg-pink-50 text-pink-600',
  'Auditoría': 'bg-orange-50 text-orange-600',
  'Consultoría': 'bg-indigo-50 text-indigo-600',
  'Otro': 'bg-gray-50 text-gray-600',
}

interface Props {
  competitors: Competitor[]
}

const inputCls = 'w-full text-xs px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900 placeholder:text-gray-400'

export function CompetitorsView({ competitors }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', website: '', specialties: [] as string[], notes: '' })

  function resetForm() {
    setForm({ name: '', website: '', specialties: [], notes: '' })
    setShowForm(false)
    setEditingId(null)
  }

  function startEdit(c: Competitor) {
    setForm({ name: c.name, website: c.website ?? '', specialties: c.specialties ?? [], notes: c.notes ?? '' })
    setEditingId(c.id)
    setShowForm(true)
  }

  function toggleSpecialty(s: string) {
    setForm(f => ({
      ...f,
      specialties: f.specialties.includes(s)
        ? f.specialties.filter(x => x !== s)
        : [...f.specialties, s],
    }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return

    startTransition(async () => {
      if (editingId) {
        await updateCompetitor(editingId, {
          name: form.name.trim(),
          website: form.website.trim() || null,
          specialties: form.specialties,
          notes: form.notes.trim() || null,
        })
      } else {
        await createCompetitor({
          name: form.name.trim(),
          website: form.website.trim() || null,
          specialties: form.specialties,
          notes: form.notes.trim() || null,
        })
      }
      resetForm()
      router.refresh()
    })
  }

  function handleDelete(id: string) {
    if (!confirm('¿Eliminar este competidor?')) return
    startTransition(async () => {
      await deleteCompetitor(id)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      {/* Add button */}
      <div className="flex justify-end">
        <button onClick={() => { resetForm(); setShowForm(true) }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors">
          <Plus className="w-3.5 h-3.5" />
          Agregar competidor
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold text-gray-700">{editingId ? 'Editar competidor' : 'Nuevo competidor'}</p>
            <button onClick={resetForm} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Nombre *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className={inputCls} placeholder="Nombre del competidor" />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Sitio web</label>
                <input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))}
                  className={inputCls} placeholder="https://..." />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Especialidades</label>
              <div className="flex flex-wrap gap-1.5">
                {SPECIALTIES.map(s => (
                  <button key={s} type="button" onClick={() => toggleSpecialty(s)}
                    className={`px-2.5 py-1 text-[10px] font-medium rounded-lg border transition-colors ${
                      form.specialties.includes(s)
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                    }`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Notas</label>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                className={`${inputCls} resize-none`} rows={2} placeholder="APIs, diferenciadores, observaciones..." />
            </div>

            <button type="submit" disabled={isPending || !form.name.trim()}
              className="px-4 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg transition-colors">
              {isPending ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear competidor'}
            </button>
          </form>
        </div>
      )}

      {/* Table */}
      {competitors.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-10 text-center">
          <Trophy className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-400">Sin competidores registrados</p>
          <p className="text-[10px] text-gray-300 mt-0.5">Agrega competidores para rastrear tratos perdidos</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Nombre</th>
                <th className="text-left px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Especialidades</th>
                <th className="text-left px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Tratos perdidos</th>
                <th className="text-right px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {competitors.map(c => (
                <tr key={c.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-gray-800">{c.name}</p>
                      {c.website && (
                        <a href={c.website} target="_blank" rel="noopener noreferrer"
                          className="text-[10px] text-violet-500 hover:underline inline-flex items-center gap-0.5 mt-0.5">
                          <Globe className="w-2.5 h-2.5" />
                          {c.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(c.specialties ?? []).map(s => (
                        <span key={s} className={`px-1.5 py-0.5 text-[9px] font-medium rounded ${SPECIALTY_COLORS[s] ?? 'bg-gray-50 text-gray-600'}`}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-sm font-bold ${(c.deal_count ?? 0) > 0 ? 'text-red-500' : 'text-gray-300'}`}>
                      {c.deal_count ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => startEdit(c)}
                        className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(c.id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
