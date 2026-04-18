'use client'

import { useState, useEffect } from 'react'
import { FileText, RefreshCw, Loader2, ChevronDown, ChevronUp, Lightbulb } from 'lucide-react'
import Markdown from 'react-markdown'

type Report = {
  id: string
  summary: string
  financial: Record<string, unknown>
  commercial: Record<string, unknown>
  seo: unknown[]
  action_items: string[]
  created_at: string
}

export function WeeklyReport() {
  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  useEffect(() => { fetchReport() }, [])

  async function fetchReport() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/ceo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'report/latest' }),
      })
      if (res.status === 404) { setReport(null); return }
      if (res.status === 500) { setError('CEO_API_KEY no configurado en Vercel'); setReport(null); return }
      if (!res.ok) throw new Error(`Error ${res.status}`)
      setReport(await res.json())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error cargando reporte')
    } finally {
      setLoading(false)
    }
  }

  async function generate() {
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch('/api/ceo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'report/weekly' }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || `Error ${res.status}`)
      }
      await fetchReport()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error generando reporte')
    } finally {
      setGenerating(false)
    }
  }

  function toggle(key: string) {
    setExpanded(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })
  }

  if (loading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="w-5 h-5 text-violet-500 animate-spin" /><span className="text-xs text-gray-500 ml-2">Cargando reporte...</span></div>
  }

  const sections = report ? [
    { key: 'financial', label: 'Financiero', data: report.financial },
    { key: 'commercial', label: 'Comercial', data: report.commercial },
    { key: 'seo', label: 'SEO', data: report.seo },
  ].filter(s => s.data && (Array.isArray(s.data) ? s.data.length > 0 : Object.keys(s.data).length > 0)) : []

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Reporte semanal</h2>
          <p className="text-xs text-gray-500 mt-0.5">Resumen general: finanzas + comercial + SEO</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchReport} className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"><RefreshCw className="w-3.5 h-3.5" /></button>
          <button onClick={generate} disabled={generating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50 rounded-lg">
            {generating ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Generando (~30-60s)...</> : <><FileText className="w-3.5 h-3.5" />Generar reporte</>}
          </button>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">{error}</div>}

      {!report ? (
        <div className="bg-white rounded-xl border border-gray-200 px-5 py-12 text-center">
          <FileText className="w-8 h-8 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500">No hay reportes aún</p>
          <p className="text-xs text-gray-500 mt-1">Genera el primer reporte con el botón de arriba</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <p className="text-[10px] text-gray-500 mb-3">
              Generado: {new Date(report.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' })}
            </p>
            <div className="prose prose-sm prose-gray max-w-none [&>p]:text-sm [&>h1]:text-lg [&>h2]:text-base [&>h3]:text-sm">
              <Markdown>{report.summary}</Markdown>
            </div>
          </div>

          {report.action_items?.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4">
              <p className="text-[10px] font-semibold text-amber-800 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5" /> Acciones recomendadas
              </p>
              <ul className="space-y-1">
                {report.action_items.map((item, i) => (
                  <li key={i} className="text-xs text-amber-900 flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5">-</span>{item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {sections.map(s => (
            <div key={s.key} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <button onClick={() => toggle(s.key)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50">
                <span className="text-xs font-semibold text-gray-700">{s.label}</span>
                {expanded.has(s.key) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {expanded.has(s.key) && (
                <div className="px-4 pb-3 border-t border-gray-100">
                  <pre className="text-[10px] text-gray-600 overflow-x-auto whitespace-pre-wrap mt-2">
                    {JSON.stringify(s.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
