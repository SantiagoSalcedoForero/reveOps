import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Avatar } from '@/components/ui/avatar'
import { Timeline } from '@/components/ui/timeline'
import { StageAdvancer } from './_components/stage-advancer'
import { DealCreatedAtEditor } from './_components/deal-created-at-editor'
import { StageHistoryDateEditor } from './_components/stage-entry-editor'
import { LeadSourceLinker } from './_components/lead-source-linker'
import { QuotationUploader } from './_components/quotation-uploader'
import { DocumentUploader } from './_components/document-uploader'
import { AddActivityForm } from './_components/add-activity-form'
import { DealMeetingsSection } from './_components/deal-meetings-section'
import { DealLeadsList } from './_components/deal-leads-list'
import { CollapsibleCard } from '@/components/ui/collapsible-card'
import { AssigneeSelector } from './_components/assignee-selector'
import { DeleteEntityButton } from '@/components/ui/delete-entity-button'
import { EntityTasksSection } from '@/components/tasks/entity-tasks-section'
import { getTasksForEntity } from '@/lib/tasks/actions'
import { formatDate, formatCOP } from '@/lib/utils/time'
import { ACTIVE_STAGES, STAGE_LABELS, STAGE_AVG_DAYS } from '@/lib/pipeline/types'
import type { DealStage } from '@/lib/pipeline/types'
import { ArrowLeft, Building2, User, Calendar, TrendingUp, Clock } from 'lucide-react'

const STAGE_PROGRESS: Record<string, number> = {
  quotation: 1, client_analysis: 2, poc: 3, selected: 4,
  vendor_creation: 5, signing: 6, paid: 7,
}

function StageBadge({ stage }: { stage: string }) {
  const colors: Record<string, string> = {
    quotation:       'bg-blue-50 text-blue-600',
    client_analysis: 'bg-indigo-50 text-indigo-600',
    poc:             'bg-violet-50 text-violet-600',
    selected:        'bg-teal-50 text-teal-600',
    vendor_creation: 'bg-amber-50 text-amber-600',
    signing:         'bg-orange-50 text-orange-600',
    paid:            'bg-green-50 text-green-700',
    lost:            'bg-red-50 text-red-600',
  }
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${colors[stage] ?? 'bg-gray-100 text-gray-500'}`}>
      {STAGE_LABELS[stage as DealStage] ?? stage}
    </span>
  )
}

function daysInStage(enteredAt: string) {
  return Math.floor((Date.now() - new Date(enteredAt).getTime()) / 86_400_000)
}

function alertColor(stage: string, days: number) {
  const avg = STAGE_AVG_DAYS[stage]
  if (!avg) return null
  if (days > avg * 1.5) return 'red'
  if (days > avg * 1.2) return 'amber'
  return 'green'
}

const ALERT_ICON_COLOR: Record<string, string> = {
  green: 'text-green-500', amber: 'text-amber-500', red: 'text-red-500',
}

export default async function DealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: dealRaw } = await supabase
    .from('deals')
    .select(`
      id, name, stage, stage_entered_at, current_value_cop, closed_value_cop,
      expected_close_date, actual_close_date, probability, notes, created_at,
      lead_id,
      company:companies!company_id(id, name, logo_url),
      contact:contacts!primary_contact_id(id, first_name, last_name, created_at),
      assignee:profiles!assigned_to(id, full_name, avatar_url),
      lead:leads!lead_id(id, first_name, last_name, email, created_at)
    `)
    .eq('id', id)
    .single()

  if (!dealRaw) notFound()
  const deal = dealRaw as any

  // Stage history
  const { data: historyRaw } = await supabase
    .from('deal_stage_history_view')
    .select('*')
    .eq('deal_id', id)
    .order('entered_at', { ascending: true })

  // Quotations
  const { data: quotationsRaw } = await supabase
    .from('quotations')
    .select('id, version_number, amount_cop, file_url, file_name, notes, is_accepted, created_at, uploaded_by, seats')
    .eq('deal_id', id)
    .order('version_number', { ascending: false })

  // Documents per stage
  const { data: documentsRaw } = await supabase
    .from('documents')
    .select('id, document_type, stage, file_url, file_name, file_size_bytes, notes, created_at')
    .eq('deal_id', id)
    .order('created_at', { ascending: false })

  // Activities
  const { data: activitiesRaw } = await supabase
    .from('activities')
    .select('id, activity_type, title, description, is_bot_activity, occurred_at, performer:profiles!performed_by(full_name)')
    .eq('deal_id', id)
    .order('occurred_at', { ascending: false })
    .limit(60)

  // Lost reasons for stage advancer
  const { data: lostReasonsRaw } = await supabase
    .from('pipeline_lost_reasons')
    .select('id, reason, stage')
    .eq('is_active', true)
    .order('sort_order')

  // Profiles for assignment
  const { data: profilesRaw } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url')
    .order('full_name')

  const history   = (historyRaw ?? []) as any[]
  const quotations = (quotationsRaw ?? []) as any[]
  const documents  = (documentsRaw ?? []) as any[]
  const activities = (activitiesRaw ?? []) as any[]
  const lostReasons = (lostReasonsRaw ?? []) as { id: string; reason: string; stage: string }[]
  const profiles    = (profilesRaw ?? []) as { id: string; full_name: string; avatar_url: string | null }[]

  // Competitors for lost modal
  const { data: competitorsRaw } = await supabase
    .from('competitors')
    .select('id, name')
    .order('name')
  const competitors = (competitorsRaw ?? []) as { id: string; name: string }[]

  const tasks = await getTasksForEntity('deal', id)

  // Contactos de la empresa del trato (para AddActivityForm y scheduler)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: companyContacts } = deal.company?.id
    ? await (supabase.from('contacts') as any)
        .select('id, first_name, last_name, email')
        .eq('company_id', deal.company.id)
        .is('deleted_at', null)
        .order('is_primary_contact', { ascending: false })
    : { data: [] as any[] }

  // Reuniones (calendar_events) vinculadas al trato
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: dealMeetings } = await (supabase.from('calendar_events') as any)
    .select('id, title, start_time, end_time, meet_link, status, google_event_id, outcome, outcome_notes')
    .eq('deal_id', id)
    .order('start_time', { ascending: false })

  // Profiles con scheduling_enabled para el modal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: schedProfiles } = await (supabase.from('profiles') as any)
    .select('id, full_name, email, scheduling_enabled')
    .not('full_name', 'is', null)
    .order('full_name')

  const stage     = deal.stage as DealStage
  const progress  = STAGE_PROGRESS[stage] ?? 0
  const days      = daysInStage(deal.stage_entered_at)
  const alert     = alertColor(stage, days)

  // Days until expected close
  // Si el trato ya se cerró (entró a signing), comparamos contra esa fecha;
  // si no, contra la fecha actual.
  const signingHistRaw = ((historyRaw ?? []) as unknown as Array<{ stage: string; entered_at: string | null }>).find(h => h.stage === 'signing')
  const signingEnteredAt = signingHistRaw?.entered_at ?? null
  const closeRefDate = signingEnteredAt
    ? new Date(signingEnteredAt).getTime()
    : Date.now()
  const daysToClose = deal.expected_close_date
    ? Math.floor((new Date(deal.expected_close_date).getTime() - closeRefDate) / 86_400_000)
    : null
  const isClosedRef = signingEnteredAt != null

  // Documents grouped by stage
  const docsByStage = ACTIVE_STAGES.reduce((acc, s) => {
    acc[s] = documents.filter((d: any) => d.stage === s)
    return acc
  }, {} as Record<string, any[]>)

  const [activeDocTab, setActiveDocTabDefault] = [stage, stage]
  void setActiveDocTabDefault

  return (
    <div className="p-5 lg:p-7 max-w-6xl mx-auto">
      <Link href="/pipeline" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 mb-5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Pipeline
      </Link>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 mb-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h1 className="text-base font-bold text-gray-900">{deal.name}</h1>
              <StageBadge stage={stage} />
            </div>
            {deal.company && (
              <Link href={`/companies/${deal.company.id}`} className="text-xs text-violet-600 hover:underline flex items-center gap-1">
                <Building2 className="w-3 h-3" />{deal.company.name}
              </Link>
            )}
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <DealCreatedAtEditor dealId={id} createdAt={deal.created_at as string | null} />
              <LeadSourceLinker dealId={id} currentLead={deal.lead as any ?? null} />
            </div>
          </div>
          <div className="text-right shrink-0">
            {deal.current_value_cop != null && (
              <p className="text-lg font-bold text-gray-900">{formatCOP(deal.current_value_cop)}</p>
            )}
            {(() => {
              const latestQ = quotations[0] as { seats?: number | null } | undefined
              const seats = latestQ?.seats ?? null
              if (seats && deal.current_value_cop != null && seats > 0) {
                const perUser = Math.round(deal.current_value_cop / seats)
                return (
                  <p className="text-[10px] text-gray-400">
                    {seats} usuarios · <span className="text-violet-600 font-medium">{formatCOP(perUser)}/usuario</span>
                  </p>
                )
              }
              return null
            })()}
            {deal.probability != null && (
              <p className="text-[10px] text-gray-400">{deal.probability}% probabilidad</p>
            )}
          </div>
        </div>

        {/* Stage progress bar */}
        <div className="mb-3">
          <div className="flex items-center gap-0.5 mb-1">
            {ACTIVE_STAGES.filter(s => s !== 'lost').map((s, i) => (
              <div key={s} className={`h-1.5 flex-1 rounded-full transition-colors
                ${i < progress ? 'bg-violet-500' : i === progress - 1 ? 'bg-violet-400' : 'bg-gray-200'}`} />
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-gray-400">Etapa {progress} de 7</span>
            <span className={`text-[10px] font-medium ${alert ? ALERT_ICON_COLOR[alert] : 'text-gray-400'}`}>
              {days} días en esta etapa
              {STAGE_AVG_DAYS[stage] && <span className="text-gray-300 ml-1">/ {STAGE_AVG_DAYS[stage]}d prom.</span>}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <StageAdvancer dealId={id} currentStage={stage} lostReasons={lostReasons} competitors={competitors} dealType={(deal as { deal_type?: string | null }).deal_type ?? null} subscriptionStartDate={(deal as { subscription_start_date?: string | null }).subscription_start_date ?? null} />
          <DeleteEntityButton entityType="deal" entityId={id} entityName={deal.name} redirectTo="/pipeline" variant="icon" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main */}
        <div className="lg:col-span-2 space-y-4">

          {/* Stage history */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Historial de etapas</p>
            {history.length === 0 ? (
              <p className="text-xs text-gray-400">Sin historial registrado</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Etapa', 'Entrada', 'Salida', 'Días', 'vs. Promedio'].map(h => (
                      <th key={h} className="pb-2 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {(() => {
                    // Inicio del ciclo = fecha de adquisición del lead (si hay),
                    // sino primer entered_at del historial de etapas.
                    const firstStageEntered = history
                      .map((x: any) => x.entered_at)
                      .filter(Boolean)
                      .sort()[0] as string | undefined
                    // Fecha de adquisición = lead.created_at o contact.created_at
                    const leadCreatedAt =
                      (deal.lead as { created_at?: string | null } | null)?.created_at
                      ?? (deal.contact as { created_at?: string | null } | null)?.created_at
                      ?? null
                    const firstEntered = leadCreatedAt
                      && (!firstStageEntered || new Date(leadCreatedAt) < new Date(firstStageEntered))
                      ? leadCreatedAt
                      : firstStageEntered

                    // Fila previa "Adquisición → Cotización" (no editable acá)
                    const quotationEntry = history.find((h: any) => h.stage === 'quotation')
                    const leadToQuotDays = leadCreatedAt && quotationEntry?.entered_at
                      ? Math.round((new Date(quotationEntry.entered_at).getTime() - new Date(leadCreatedAt).getTime()) / 86_400_000)
                      : null

                    const sourceLabel = deal.lead ? 'Lead → Cotización' : 'Contacto → Cotización'
                    const editHint = deal.lead ? 'Editar en el lead' : 'Editar en el contacto'

                    const preRow = leadCreatedAt ? (
                      <tr key="lead-row" className="bg-amber-50/40">
                        <td className="py-2 font-medium text-amber-700">{sourceLabel}</td>
                        <td className="py-2 text-amber-700">{formatDate(leadCreatedAt)}</td>
                        <td className="py-2 text-amber-700">{quotationEntry?.entered_at ? formatDate(quotationEntry.entered_at) : '—'}</td>
                        <td className="py-2 text-amber-700">{leadToQuotDays != null ? `${leadToQuotDays}d` : '—'}</td>
                        <td className="py-2 text-[10px] text-amber-600 italic">{editHint}</td>
                      </tr>
                    ) : (
                      <tr key="lead-row-empty" className="bg-amber-50/40">
                        <td colSpan={5} className="py-2 text-[11px] text-amber-600 italic">
                          Vincula un lead o contacto al trato para ver la fecha de adquisición
                        </td>
                      </tr>
                    )

                    return <>{preRow}{history.map((h: any) => {
                      const dur = h.duration_hours ? Math.round(h.duration_hours / 24) : null
                      const avg = STAGE_AVG_DAYS[h.stage]
                      const color = dur && avg
                        ? (dur > avg * 1.5 ? 'text-red-400' : dur > avg * 1.2 ? 'text-amber-400' : 'text-green-500')
                        : 'text-gray-400'
                      const isPaid = h.stage === 'paid'
                      const isSigning = h.stage === 'signing'
                      // Totales: ciclo de venta (lead → signing) y ciclo de pago (lead → paid)
                      const cycleDays = (isPaid || isSigning) && firstEntered && h.entered_at
                        ? Math.round((new Date(h.entered_at).getTime() - new Date(firstEntered).getTime()) / 86_400_000)
                        : null
                      return (
                        <tr key={h.id ?? h.stage}>
                          <td className="py-2 font-medium text-gray-700">{STAGE_LABELS[h.stage as DealStage] ?? h.stage}</td>
                          <td className="py-2">
                            <StageHistoryDateEditor dealId={id} historyId={h.id ?? null} stage={h.stage} value={h.entered_at ?? null} field="entered_at" />
                          </td>
                          <td className="py-2">
                            <StageHistoryDateEditor dealId={id} historyId={h.id ?? null} stage={h.stage} value={h.exited_at ?? null} field="exited_at" isCurrent={h.exited_at == null} />
                          </td>
                          {isPaid ? (
                            <td colSpan={2} className="py-2 font-semibold text-emerald-600">
                              {cycleDays != null ? `${cycleDays}d ciclo de pago (lead → pago)` : '—'}
                            </td>
                          ) : isSigning ? (
                            <td colSpan={2} className="py-2 font-semibold text-violet-600">
                              {cycleDays != null ? `${cycleDays}d ciclo de venta (lead → firma)` : '—'}
                            </td>
                          ) : (
                            <>
                              <td className="py-2 text-gray-500">{dur != null ? `${dur}d` : '—'}</td>
                              <td className={`py-2 font-medium ${color}`}>
                                {dur != null && avg ? `${Math.round((dur / avg) * 100)}%` : '—'}
                              </td>
                            </>
                          )}
                        </tr>
                      )
                    })}</>
                  })()}
                </tbody>
              </table>
            )}
          </div>

          {/* Quotations */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Cotizaciones</p>
            {quotations.length === 0 ? (
              <p className="text-xs text-gray-400 mb-3">Sin cotizaciones</p>
            ) : (
              <ul className="space-y-2 mb-4">
                {quotations.map((q: any) => (
                  <li key={q.id} className="flex items-center gap-3 text-xs py-2 border-b border-gray-50 last:border-0">
                    <span className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 font-bold flex items-center justify-center text-[10px] shrink-0">
                      v{q.version_number}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-800">{formatCOP(q.amount_cop)}</span>
                        {q.is_accepted && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-50 text-green-600 rounded-full">Aceptada</span>
                        )}
                      </div>
                      {q.notes && <p className="text-[10px] text-gray-400 truncate">{q.notes}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-gray-400">{formatDate(q.created_at)}</p>
                      {q.file_url && (
                        <a href={q.file_url} target="_blank" rel="noopener noreferrer"
                          className="text-[10px] text-violet-500 hover:underline">Descargar</a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <QuotationUploader dealId={id} />
          </div>

          {/* Documents (colapsable, persistido por trato+usuario) */}
          <DocumentsSection deal={deal} docsByStage={docsByStage} defaultTab={activeDocTab} />

          {/* Reuniones agendadas */}
          <DealMeetingsSection
            dealId={id}
            dealName={deal.name}
            meetings={(dealMeetings ?? []) as any}
            profiles={(schedProfiles ?? []) as any}
            companyContacts={((companyContacts ?? []) as any[]).map(c => ({
              id: c.id,
              name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Contacto',
              email: c.email ?? null,
            }))}
            defaultContactId={deal.contact?.id ?? null}
          />

          {/* Tareas (colapsable) — justo encima de actividad */}
          <EntityTasksSection
            entityType="deal"
            entityId={id}
            tasks={tasks as any}
            profiles={profiles as any}
            currentUserId={user.id}
            suggestedContacts={((companyContacts ?? []) as any[]).map(c => ({
              id: c.id,
              name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Contacto',
              email: c.email ?? null,
            }))}
          />

          {/* Actividad (nota, llamada, reunión, whatsapp) + timeline */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Actividad</p>
            <AddActivityForm dealId={id} contacts={(companyContacts ?? []) as { id: string; first_name: string | null; last_name: string | null }[]} />
            <div className="mt-4">
              <Timeline activities={activities} />
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4 lg:sticky lg:top-5 lg:self-start">
          {/* Company & contact & leads */}
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 space-y-3">
            {deal.company && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Empresa</p>
                <Link href={`/companies/${deal.company.id}`} className="flex items-center gap-2 hover:bg-gray-50 rounded-lg p-1 -m-1">
                  <Avatar name={deal.company.name} imageUrl={(deal.company as { logo_url?: string | null }).logo_url ?? null} size="sm" square />
                  <span className="text-xs font-medium text-violet-600 hover:underline">{deal.company.name}</span>
                </Link>
              </div>
            )}
            {deal.contact && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Contacto principal</p>
                <Link href={`/contacts/${deal.contact.id}`} className="flex items-center gap-2 hover:bg-gray-50 rounded-lg p-1 -m-1">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs text-violet-600 hover:underline">
                    {[deal.contact.first_name, deal.contact.last_name].filter(Boolean).join(' ')}
                  </span>
                </Link>
              </div>
            )}
            <DealLeadsList dealId={id} />
          </div>

          {/* Assignment */}
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Asignado a</p>
            <AssigneeSelector dealId={id} currentAssigneeId={deal.assignee?.id ?? null} profiles={profiles} />
          </div>

          {/* Dates */}
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 space-y-2.5">
            {deal.expected_close_date && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Cierre esperado</p>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-gray-400" />
                  <span className="text-xs text-gray-700">{formatDate(deal.expected_close_date)}</span>
                  {daysToClose != null && (
                    <span className={`text-[10px] font-medium ml-auto ${daysToClose < 0 ? 'text-red-500' : daysToClose < 14 ? 'text-amber-500' : 'text-green-600'}`}>
                      {isClosedRef
                        ? (daysToClose < 0
                            ? `${Math.abs(daysToClose)}d tarde`
                            : daysToClose === 0 ? 'a tiempo' : `${daysToClose}d antes`)
                        : (daysToClose < 0
                            ? `${Math.abs(daysToClose)}d vencido`
                            : `${daysToClose}d restantes`)}
                    </span>
                  )}
                </div>
              </div>
            )}
            {(() => {
              const signingEntry = history.find((h: any) => h.stage === 'signing')
              const paidEntry    = history.find((h: any) => h.stage === 'paid')
              return (
                <>
                  {signingEntry && (
                    <div>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Fecha de cierre (firma y facturación)</p>
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3 h-3 text-violet-500" />
                        <StageHistoryDateEditor
                          dealId={id}
                          historyId={signingEntry.id ?? null}
                          stage="signing"
                          value={signingEntry.entered_at ?? null}
                          field="entered_at"
                        />
                      </div>
                    </div>
                  )}
                  {paidEntry && (
                    <div>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Fecha de pago</p>
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3 h-3 text-green-500" />
                        <StageHistoryDateEditor
                          dealId={id}
                          historyId={paidEntry.id ?? null}
                          stage="paid"
                          value={paidEntry.entered_at ?? null}
                          field="entered_at"
                        />
                      </div>
                    </div>
                  )}
                </>
              )
            })()}
            {deal.probability != null && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Probabilidad</p>
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full" style={{ width: `${deal.probability}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-gray-700">{deal.probability}%</span>
                </div>
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">En etapa actual</p>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-gray-400" />
                <span className={`text-xs font-medium ${alert ? ALERT_ICON_COLOR[alert] : 'text-gray-600'}`}>
                  {days} días
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Documents section as a local sub-component
function DocumentsSection({ deal, docsByStage, defaultTab }: {
  deal: any
  docsByStage: Record<string, any[]>
  defaultTab: string
}) {
  return (
    <CollapsibleCard
      storageKey={`collapsed:deal:${deal.id}:docs`}
      maxHeight="500px"
      header={
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
          Documentos por etapa
        </p>
      }
    >
      <div className="space-y-4">
        {ACTIVE_STAGES.map(s => {
          const docs = docsByStage[s] ?? []
          const isActive = s === deal.stage
          return (
            <details key={s} open={isActive} className="group">
              <summary className={`flex items-center justify-between cursor-pointer rounded-lg px-3 py-2 text-xs font-medium select-none list-none
                ${isActive ? 'bg-violet-50 text-violet-700' : 'text-gray-600 hover:bg-gray-50'}`}>
                <span className="flex items-center gap-2">
                  <svg className="w-3 h-3 text-gray-400 transition-transform group-open:rotate-90" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                  {STAGE_LABELS[s]}
                </span>
                <span className="text-[10px] text-gray-400">{docs.length} doc{docs.length !== 1 ? 's' : ''}</span>
              </summary>
              <div className="mt-2 pl-2">
                {docs.length > 0 && (
                  <ul className="space-y-1.5 mb-3">
                    {docs.map((d: any) => (
                      <li key={d.id} className="flex items-center gap-2 text-xs">
                        <span className="flex-1 text-gray-700 truncate">{d.file_name}</span>
                        <span className="text-gray-400 shrink-0">{formatDate(d.created_at)}</span>
                        {d.file_url && (
                          <a href={d.file_url} target="_blank" rel="noopener noreferrer"
                            className="text-violet-500 hover:underline shrink-0 text-[10px]">Ver</a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {isActive && <DocumentUploader dealId={deal.id} stage={s} />}
              </div>
            </details>
          )
        })}
      </div>
    </CollapsibleCard>
  )
}
