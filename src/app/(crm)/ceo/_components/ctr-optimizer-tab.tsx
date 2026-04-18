'use client'

import { useState, useEffect } from 'react'
import { Search, Loader2, ChevronDown, ChevronUp, ExternalLink, ClipboardCopy, Check, BarChart3, Calendar, Clock, Archive, RotateCcw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type TitleOption = { title: string; chars: number; reasoning: string }
type DescriptionOption = { description: string; chars: number }
type Analysis = {
  diagnosis: string
  title_options: TitleOption[]
  description_options: DescriptionOption[]
  h1_suggestion: string
  content_suggestion: string
}

type Opportunity = { id?: string; url: string; impressions: number; clicks: number; ctr: number; position: number; analysis: Analysis }
type CtrResult = { opportunities: Opportunity[]; count: number }

type MeasureResult = {
  opportunity_id: string; url: string; days_since_applied: number; suggested_wait_days: number
  ready_to_measure: boolean
  before: { impressions: number; ctr: number }
  after: { impressions: number; clicks: number; ctr: number }
  improvement: number; improvement_pct: number; improved: boolean; verdict: string
  new_analysis?: Analysis
}

type SavedOpportunity = {
  id: string; url: string; impressions: number; clicks: number; ctr: number; position: number
  analysis: Analysis; status: string; applied_at: string | null
  ctr_before: number | null; ctr_after: number | null; created_at: string; measured_at: string | null
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-600',
  applied: 'bg-emerald-50 text-emerald-700',
  measuring: 'bg-blue-50 text-blue-700',
  archived: 'bg-violet-50 text-violet-700',
}

function daysSince(date: string | null): number | null {
  if (!date) return null
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000)
}

export function CtrOptimizerTab() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CtrResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [days, setDays] = useState(28)
  const [minImpressions, setMinImpressions] = useState(100)
  const [maxCtr, setMaxCtr] = useState(0.03)
  const [maxPosition, setMaxPosition] = useState(20)
  const [copied, setCopied] = useState<string | null>(null)
  const [history, setHistory] = useState<SavedOpportunity[]>([])
  const [showHistory, setShowHistory] = useState(true)
  const [showArchived, setShowArchived] = useState(false)
  const [measuring, setMeasuring] = useState<string | null>(null)
  const [measureResults, setMeasureResults] = useState<Record<string, MeasureResult>>({})
  const supabase = createClient()

  useEffect(() => { loadHistory() }, [])

  async function loadHistory() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from('ctr_opportunities') as any)
      .select('*').order('created_at', { ascending: false }).limit(50)
    if (data) setHistory(data as SavedOpportunity[])
  }

  async function analyze() {
    setLoading(true); setError(null); setExpandedId(null)
    try {
      const res = await fetch('/api/ceo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'ctr/analyze', days, min_impressions: minImpressions, max_ctr: maxCtr, max_position: maxPosition }),
      })
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || d.detail || `Error ${res.status}`) }
      setResult(await res.json()); await loadHistory()
    } catch (e) { setError(e instanceof Error ? e.message : 'Error analizando CTR') }
    finally { setLoading(false) }
  }

  async function measureOpportunity(id: string) {
    setMeasuring(id)
    try {
      const res = await fetch('/api/ceo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'ctr/measure', opportunity_id: id }),
      })
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || d.detail || `Error ${res.status}`) }
      const data = await res.json() as MeasureResult
      setMeasureResults(prev => ({ ...prev, [id]: data }))
      await loadHistory()
    } catch (e) { setError(e instanceof Error ? e.message : 'Error midiendo') }
    finally { setMeasuring(null) }
  }

  function buildPrompt(analysis: Analysis, url: string): string {
    const urlPath = url.replace('https://www.verifty.com', '')
    return `Necesito optimizar el SEO de esta página: ${url}

CAMBIOS A APLICAR:

1. Título (meta title): cambiar a "${analysis.title_options?.[0]?.title ?? ''}"
2. Meta description: cambiar a "${analysis.description_options?.[0]?.description ?? ''}"
3. H1: cambiar a "${analysis.h1_suggestion ?? ''}"
4. Agregar este párrafo al inicio del contenido (después del H1):
"${analysis.content_suggestion ?? ''}"

Buscar el archivo que corresponde a la ruta ${urlPath} en el repo.
Modificar el metadata (title + description) y el H1.
El párrafo sugerido va después del H1, antes del contenido actual.

NO cambiar nada más del contenido existente.
Reportar: archivo modificado + cambios exactos.`
  }

  async function copyPrompt(analysis: Analysis, url: string, keyOverride?: string) {
    await navigator.clipboard.writeText(buildPrompt(analysis, url))
    setCopied(keyOverride ?? url); setTimeout(() => setCopied(null), 2000)
  }

  async function updateStatus(id: string, status: string, extra?: Record<string, unknown>) {
    const update: Record<string, unknown> = { status, ...extra }
    if (status === 'applied' && !extra?.applied_at) update.applied_at = new Date().toISOString()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase.from('ctr_opportunities') as any).update(update).eq('id', id)
    await loadHistory()
  }

  async function archiveOpportunity(id: string) {
    await updateStatus(id, 'archived')
    setMeasureResults(prev => { const n = { ...prev }; delete n[id]; return n })
  }

  async function reapplyOpportunity(id: string, newAnalysis: Analysis, currentCtrAfter: number) {
    await updateStatus(id, 'applied', {
      applied_at: new Date().toISOString(),
      ctr_before: currentCtrAfter,
      ctr_after: null,
      measured_at: null,
      analysis: newAnalysis,
    })
    setMeasureResults(prev => { const n = { ...prev }; delete n[id]; return n })
  }

  const activeHistory = history.filter(h => h.status !== 'archived')
  const archivedHistory = history.filter(h => h.status === 'archived')

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      <div>
        <p className="text-sm font-semibold text-gray-900">Oportunidades de CTR</p>
        <p className="text-xs text-gray-500 mt-0.5">URLs con alto volumen de impresiones y bajo CTR. Claude Sonnet analiza cada una y sugiere títulos y descriptions optimizados.</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Días', value: days, set: setDays, step: undefined },
            { label: 'Impresiones mín.', value: minImpressions, set: setMinImpressions, step: undefined },
            { label: 'CTR máx.', value: maxCtr, set: setMaxCtr, step: 0.01 },
            { label: 'Posición máx.', value: maxPosition, set: setMaxPosition, step: undefined },
          ].map(f => (
            <div key={f.label}>
              <label className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide">{f.label}</label>
              <input type="number" step={f.step} value={f.value} onChange={e => f.set(Number(e.target.value))}
                className="w-full mt-1 text-sm px-3 py-2 border border-gray-200 rounded-lg outline-none focus:border-violet-400 text-gray-900" />
            </div>
          ))}
        </div>
        <button onClick={analyze} disabled={loading}
          className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-50 rounded-lg">
          {loading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Analizando (60-120s)...</> : <><Search className="w-3.5 h-3.5" />Buscar oportunidades</>}
        </button>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">{error}</div>}

      {/* New results */}
      {result && (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-700">{result.count} oportunidades encontradas</p>
          {result.opportunities.map((o, i) => {
            const key = `new-${i}`
            return <OpportunityCard key={key} expanded={expandedId === key} onToggle={() => setExpandedId(expandedId === key ? null : key)}
              url={o.url} impressions={o.impressions} clicks={o.clicks} ctr={o.ctr} position={o.position}
              analysis={o.analysis} onCopy={() => copyPrompt(o.analysis, o.url)} copied={copied === o.url} />
          })}
        </div>
      )}

      {/* Active history */}
      {activeHistory.length > 0 && (
        <div>
          <button onClick={() => setShowHistory(!showHistory)}
            className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 hover:text-gray-700">
            <span>{showHistory ? '▾' : '▸'}</span> Análisis anteriores ({activeHistory.length})
          </button>
          {showHistory && (
            <div className="space-y-2">
              {activeHistory.map(h => {
                const hKey = `hist-${h.id}`
                const isExpanded = expandedId === hKey
                const daysApplied = daysSince(h.applied_at)
                const readyToMeasure = daysApplied != null && daysApplied >= 14
                const mr = measureResults[h.id]
                const isAppliedOrMeasuring = h.status === 'applied' || h.status === 'measuring'

                return (
                  <div key={h.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3">
                      <button onClick={() => setExpandedId(isExpanded ? null : hKey)} className="flex-1 min-w-0 text-left">
                        <p className="text-xs font-medium text-gray-900 truncate">{h.url.replace('https://www.verifty.com', '')}</p>
                        <div className="flex gap-3 mt-1 text-[10px] text-gray-500 flex-wrap">
                          <span>{h.impressions?.toLocaleString()} imp</span>
                          <span>{(h.ctr * 100).toFixed(1)}% CTR</span>
                          <span>pos {h.position?.toFixed(1)}</span>
                          <span>{new Date(h.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                          {h.ctr_after != null && (
                            <span className={`font-bold ${h.ctr_after > h.ctr ? 'text-emerald-600' : 'text-red-500'}`}>
                              {h.ctr_after > h.ctr ? '↑' : '↓'} {(h.ctr_after * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                        {isAppliedOrMeasuring && daysApplied != null && (
                          <p className={`text-[10px] mt-1 flex items-center gap-1 ${readyToMeasure ? 'text-emerald-600' : 'text-gray-400'}`}>
                            <Calendar className="w-2.5 h-2.5" />
                            Aplicado hace {daysApplied} días
                          </p>
                        )}
                      </button>
                      <select value={h.status} onChange={e => updateStatus(h.id, e.target.value)}
                        className={`text-[10px] font-medium px-2 py-1 rounded-full border-0 cursor-pointer shrink-0 ${STATUS_STYLES[h.status] ?? STATUS_STYLES.pending}`}>
                        <option value="pending">Pendiente</option>
                        <option value="applied">Aplicado</option>
                        <option value="measuring">Midiendo</option>
                      </select>
                      <button onClick={() => setExpandedId(isExpanded ? null : hKey)}>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 border-t border-gray-100 space-y-3">
                        {/* Measure section */}
                        {isAppliedOrMeasuring && !mr && (
                          <div className="mt-3">
                            {!readyToMeasure && daysApplied != null ? (
                              <div className="space-y-2">
                                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  Espera ~{14 - daysApplied} días más para resultados confiables en Search Console
                                </div>
                                <button disabled title={`Espera ${14 - daysApplied} días más`}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-gray-400 bg-gray-100 rounded-lg cursor-not-allowed">
                                  <BarChart3 className="w-3.5 h-3.5" />Medir resultados
                                </button>
                              </div>
                            ) : (
                              <button onClick={() => measureOpportunity(h.id)} disabled={measuring === h.id}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg">
                                {measuring === h.id
                                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Consultando Search Console (15-30s)...</>
                                  : <><BarChart3 className="w-3.5 h-3.5" />Medir resultados</>}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Measure results */}
                        {mr && (
                          <div className={`mt-3 rounded-xl border px-4 py-3 ${mr.improved ? 'bg-emerald-50/50 border-emerald-200' : 'bg-red-50/50 border-red-200'}`}>
                            <p className="text-xs font-semibold text-gray-900 mb-3">
                              Resultados después de {mr.days_since_applied} días
                            </p>

                            <div className="grid grid-cols-2 gap-4 mb-3">
                              <div className="bg-white/60 rounded-lg px-3 py-2">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wide">Antes</p>
                                <p className="text-xl font-bold text-gray-900">{(mr.before.ctr * 100).toFixed(1)}%</p>
                                <p className="text-[10px] text-gray-500">{mr.before.impressions.toLocaleString()} imp</p>
                              </div>
                              <div className="bg-white/60 rounded-lg px-3 py-2">
                                <p className="text-[10px] text-gray-500 uppercase tracking-wide">Ahora</p>
                                <p className={`text-xl font-bold ${mr.improved ? 'text-emerald-700' : 'text-red-600'}`}>{(mr.after.ctr * 100).toFixed(1)}%</p>
                                <p className="text-[10px] text-gray-500">{mr.after.impressions.toLocaleString()} imp · {mr.after.clicks} clics</p>
                              </div>
                            </div>

                            <p className={`text-sm font-bold mb-3 ${mr.improved ? 'text-emerald-700' : 'text-red-600'}`}>
                              {mr.verdict} {mr.improvement_pct > 0 ? `+${mr.improvement_pct.toFixed(0)}%` : `${mr.improvement_pct.toFixed(0)}%`}
                            </p>

                            {mr.improved ? (
                              <button onClick={() => archiveOpportunity(h.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg">
                                <Archive className="w-3.5 h-3.5" />Archivar
                              </button>
                            ) : (
                              <div className="space-y-3 pt-3 border-t border-red-200">
                                <p className="text-[10px] font-semibold text-red-700 uppercase tracking-wide">Nueva estrategia sugerida</p>
                                {mr.new_analysis && <AnalysisSection analysis={mr.new_analysis} />}
                                <div className="flex gap-2 flex-wrap">
                                  {mr.new_analysis && (
                                    <button onClick={() => copyPrompt(mr.new_analysis!, h.url, `new-${h.url}`)}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                                        copied === `new-${h.url}` ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-600 text-white hover:bg-red-700'
                                      }`}>
                                      {copied === `new-${h.url}` ? <><Check className="w-3.5 h-3.5" />Prompt copiado</> : <><ClipboardCopy className="w-3.5 h-3.5" />Copiar nuevo prompt</>}
                                    </button>
                                  )}
                                  {mr.new_analysis && (
                                    <button onClick={() => reapplyOpportunity(h.id, mr.new_analysis!, mr.after.ctr)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg">
                                      <RotateCcw className="w-3.5 h-3.5" />Marcar como re-aplicado
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Original analysis */}
                        {h.analysis && !mr && <AnalysisSection analysis={h.analysis} />}

                        {!mr && (
                          <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                            <button onClick={() => copyPrompt(h.analysis, h.url)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                                copied === h.url ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-violet-600 text-white hover:bg-violet-700'
                              }`}>
                              {copied === h.url ? <><Check className="w-3.5 h-3.5" />Prompt copiado</> : <><ClipboardCopy className="w-3.5 h-3.5" />Copiar prompt para Claude Code</>}
                            </button>
                            <a href={h.url} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] text-violet-600 hover:underline ml-auto">
                              Ver página <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Archived */}
      {archivedHistory.length > 0 && (
        <div>
          <button onClick={() => setShowArchived(!showArchived)}
            className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 hover:text-gray-700">
            <span>{showArchived ? '▾' : '▸'}</span> Archivadas ({archivedHistory.length})
          </button>
          {showArchived && (
            <div className="space-y-2">
              {archivedHistory.map(h => (
                <div key={h.id} className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-700 truncate">{h.url.replace('https://www.verifty.com', '')}</p>
                    <div className="flex gap-3 mt-1 text-[10px] text-gray-500">
                      <span>{(h.ctr * 100).toFixed(1)}% → {h.ctr_after != null ? `${(h.ctr_after * 100).toFixed(1)}%` : '—'}</span>
                      {h.ctr_after != null && h.ctr_after > h.ctr && (
                        <span className="text-emerald-600 font-bold">+{(((h.ctr_after - h.ctr) / Math.max(h.ctr, 0.001)) * 100).toFixed(0)}%</span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-medium px-2 py-1 rounded-full bg-violet-50 text-violet-700">Archivada</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function AnalysisSection({ analysis }: { analysis: Analysis }) {
  if (!analysis?.diagnosis) return null
  return (
    <div className="space-y-3 mt-3">
      <div>
        <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Diagnóstico</p>
        <p className="text-xs text-gray-700">{analysis.diagnosis}</p>
      </div>
      {analysis.title_options?.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Títulos sugeridos</p>
          <div className="space-y-1.5">
            {analysis.title_options.map((t, j) => (
              <div key={j} className="bg-violet-50 rounded-lg px-3 py-2">
                <p className="text-xs font-medium text-violet-900">{t.title}</p>
                <p className="text-[10px] text-violet-600 mt-0.5">{t.chars} chars — {t.reasoning}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {analysis.description_options?.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Descriptions sugeridas</p>
          <div className="space-y-1.5">
            {analysis.description_options.map((d, j) => (
              <div key={j} className="bg-blue-50 rounded-lg px-3 py-2">
                <p className="text-xs text-blue-900">{d.description}</p>
                <p className="text-[10px] text-blue-600 mt-0.5">{d.chars} chars</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {analysis.h1_suggestion && (
        <div>
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">H1 sugerido</p>
          <p className="text-xs text-gray-800 bg-gray-50 rounded-lg px-3 py-2">{analysis.h1_suggestion}</p>
        </div>
      )}
      {analysis.content_suggestion && (
        <div>
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-wide mb-1">Sugerencia de contenido</p>
          <p className="text-xs text-gray-700">{analysis.content_suggestion}</p>
        </div>
      )}
    </div>
  )
}

function OpportunityCard({ expanded, onToggle, url, impressions, clicks, ctr, position, analysis, onCopy, copied }: {
  expanded: boolean; onToggle: () => void; url: string; impressions: number; clicks: number; ctr: number; position: number
  analysis: Analysis; onCopy: () => void; copied: boolean
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <button onClick={onToggle} className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-900 truncate">{url.replace('https://www.verifty.com', '')}</p>
          <div className="flex gap-4 mt-1 text-[10px] text-gray-500">
            <span>{impressions.toLocaleString()} imp</span>
            <span>{clicks} clics</span>
            <span className={`font-bold ${ctr < 0.01 ? 'text-red-500' : ctr < 0.02 ? 'text-amber-600' : 'text-gray-700'}`}>{(ctr * 100).toFixed(1)}% CTR</span>
            <span>pos {position.toFixed(1)}</span>
          </div>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 mt-1" />}
      </button>
      {expanded && analysis && (
        <div className="px-4 pb-4 border-t border-gray-100">
          <AnalysisSection analysis={analysis} />
          <div className="flex items-center gap-2 pt-2 mt-3 border-t border-gray-100">
            <button onClick={onCopy}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                copied ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-violet-600 text-white hover:bg-violet-700'
              }`}>
              {copied ? <><Check className="w-3.5 h-3.5" />Prompt copiado</> : <><ClipboardCopy className="w-3.5 h-3.5" />Copiar prompt para Claude Code</>}
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] text-violet-600 hover:underline ml-auto">
              Ver página <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
