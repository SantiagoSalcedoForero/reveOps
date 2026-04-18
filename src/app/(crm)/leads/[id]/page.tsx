import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { ChevronLeft, Building2, Globe, Link2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getAssignableProfiles } from '@/lib/users/queries'
import { convertLeadToContact } from '@/lib/leads/actions'
import { LeadStatusUpdater } from './_components/lead-status-updater'
import { LeadEditor } from './_components/lead-editor'
import { LeadTimeline } from './_components/lead-timeline'
import { MeetingsCard } from '@/components/meetings/meetings-card'
import { WhatsAppConversationPanel } from '@/components/whatsapp/whatsapp-conversation-panel'
import { InitiateChatButton } from '@/components/whatsapp/initiate-chat-button'
import { SOURCE_LABELS, SOURCE_STYLES } from '@/lib/leads/types'
import type { LeadStatus, LeadSource } from '@/lib/leads/types'
import { LeadScoreBadge } from '@/components/leads/lead-score-badge'
import { EditableAvatar } from '@/components/ui/editable-avatar'
import { Avatar } from '@/components/ui/avatar'
import { DeleteEntityButton } from '@/components/ui/delete-entity-button'
import { EmailThreadList } from './_components/email-thread-list'
import { EntityTasksSection } from '@/components/tasks/entity-tasks-section'
import { getTasksForEntity } from '@/lib/tasks/actions'
import { ConsentRecordCard } from '@/components/leads/consent-record-card'
import { AttachmentsBar } from '@/components/ui/attachments-bar'
import type { LeadClassification } from '@/lib/leads/lead-scoring'

function InfoRow({ icon: Icon, label, value }: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
}) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-gray-50 last:border-0">
      <Icon className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">{label}</p>
        <p className="text-xs text-gray-700 mt-0.5 break-all">{value}</p>
      </div>
    </div>
  )
}

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: leadRaw, error }, profiles] = await Promise.all([
    supabase
      .from('leads')
      .select(`*, assignee:profiles!assigned_to(id, full_name, avatar_url), company:companies!company_id(id, name, domain, industry, logo_url)`)
      .eq('id', id)
      .single(),
    getAssignableProfiles(),
  ])

  if (error || !leadRaw) notFound()
  const lead = leadRaw as any

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: activitiesRaw } = await (supabase.from('activities') as any)
    .select('id, activity_type, title, description, is_bot_activity, occurred_at, metadata, performer:profiles!performed_by(full_name)')
    .eq('lead_id', id)
    .order('occurred_at', { ascending: false })
    .limit(50)

  // For email activities, fetch the latest message in the matching thread
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: emailMessages } = await (supabase.from('email_messages') as any)
    .select('id, from_email, to_emails, subject, body_text, snippet, sent_at, thread:email_threads!thread_id(lead_id)')
    .order('sent_at', { ascending: false })
    .limit(50)

  // Attach the closest email_message (by time) to each email activity
  const activities = ((activitiesRaw ?? []) as any[]).map(a => {
    if (a.activity_type !== 'email_sent' && a.activity_type !== 'email_received') return a
    const matching = ((emailMessages ?? []) as any[])
      .filter(m => m.thread?.lead_id === id)
      .reduce<any>((best, m) => {
        const diff = Math.abs(new Date(m.sent_at).getTime() - new Date(a.occurred_at).getTime())
        if (!best || diff < best._diff) return { ...m, _diff: diff }
        return best
      }, null)
    return { ...a, email_message: matching }
  })

  // Tasks for this lead
  const tasks = await getTasksForEntity('lead', id)

  // Calendar events linked to this lead
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: meetings } = await (supabase.from('calendar_events') as any)
    .select('id, title, start_time, end_time, meet_link, status, google_event_id, outcome, outcome_notes')
    .eq('lead_id', id)
    .order('start_time', { ascending: false })

  // Most recent consent record for this lead
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: consentRecord } = await (supabase.from('consent_records') as any)
    .select('*')
    .eq('lead_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  // Email threads linked to this lead
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: threadsRaw } = await (supabase.from('email_threads') as any)
    .select(`
      id, gmail_thread_id, subject, participant_emails, message_count, last_message_at,
      messages:email_messages(id, from_email, subject, snippet, body_text, direction, sent_at)
    `)
    .eq('lead_id', id)
    .order('last_message_at', { ascending: false })
    .limit(20)
  const emailThreads = (threadsRaw ?? []) as any[]

  const fullName = [lead.first_name, lead.last_name].filter(Boolean).join(' ') || 'Sin nombre'
  const initials = fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="p-5 lg:p-7 max-w-6xl">

      {/* Back + header */}
      <div className="mb-5">
        <Link
          href="/leads"
          className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mb-3 transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Leads
        </Link>

        <div className="flex flex-wrap items-start gap-4">
          {/* Avatar + name */}
          <div className="flex items-center gap-3">
            <EditableAvatar
              entityType="lead"
              entityId={lead.id}
              name={fullName}
              imageUrl={lead.avatar_url}
              size="lg"
            />
            <div>
              <h1 className="text-xl font-bold text-gray-900">{fullName}</h1>
              {lead.job_title && (
                <p className="text-xs text-gray-500">{lead.job_title}
                  {lead.company_name && <span className="text-gray-400"> · {lead.company?.name ?? lead.company_name}</span>}
                </p>
              )}
            </div>
          </div>

          {/* Right side: score badge + status + actions */}
          <div className="ml-auto flex items-center gap-3 flex-wrap">
            {lead.lead_classification && (
              <LeadScoreBadge
                score={lead.score ?? 0}
                classification={(lead.lead_classification as LeadClassification) ?? 'NO_CALIFICA'}
              />
            )}
            <LeadStatusUpdater leadId={lead.id} currentStatus={lead.status as LeadStatus} />
            <InitiateChatButton leadId={lead.id} profileId={user.id} />
            {lead.status !== 'converted' && (
              <form action={convertLeadToContact.bind(null, lead.id)}>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition-colors"
                >
                  Convertir a contacto
                </button>
              </form>
            )}
            {lead.status === 'converted' && (
              <span className="text-xs text-green-600 font-medium bg-green-50 px-2.5 py-1 rounded-lg">
                Convertido
              </span>
            )}
            <DeleteEntityButton entityType="lead" entityId={lead.id} entityName={fullName} redirectTo="/leads" variant="icon" />
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Left — info cards */}
        <div className="lg:col-span-2 space-y-4">

          {/* Contact info — inline editable */}
          <LeadEditor lead={lead} profiles={profiles} />

          {/* Source & UTMs */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Origen y conversión
            </h2>
            {lead.source && (
              <div className="py-2.5 border-b border-gray-50">
                <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-1">Canal</p>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${SOURCE_STYLES[lead.source as LeadSource]}`}>
                  {SOURCE_LABELS[lead.source as LeadSource]}
                </span>
              </div>
            )}
            {lead.detected_source && (
              <InfoRow icon={Link2} label="Canal detectado" value={lead.detected_source} />
            )}
            {lead.created_via && (
              <InfoRow icon={Link2} label="Origen" value={
                lead.created_via === 'manual' ? 'Manual' :
                lead.created_via === 'website_form' ? `Formulario: ${lead.created_via_form ?? 'web'}` :
                lead.created_via === 'whatsapp_bot' ? 'WhatsApp Bot' :
                lead.created_via
              } />
            )}
            <InfoRow icon={Globe}  label="Primera página visitada"  value={lead.first_page_url} />
            <InfoRow icon={Globe}  label="Página de conversión"     value={lead.conversion_page_url} />
            <InfoRow icon={Link2}  label="Referrer"                  value={lead.referrer} />
            <InfoRow icon={Link2}  label="Trigger de conversión"    value={lead.conversion_trigger} />
            {lead.utm_source   && <InfoRow icon={Link2} label="UTM Source"   value={lead.utm_source} />}
            {lead.utm_medium   && <InfoRow icon={Link2} label="UTM Medium"   value={lead.utm_medium} />}
            {lead.utm_campaign && <InfoRow icon={Link2} label="UTM Campaign" value={lead.utm_campaign} />}
            {lead.utm_content  && <InfoRow icon={Link2} label="UTM Content"  value={lead.utm_content} />}
            {lead.session_id   && <InfoRow icon={Link2} label="Session ID"   value={lead.session_id.slice(0, 8) + '...'} />}
          </div>

          {/* Assignee */}
          {lead.assignee && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Asignado a
              </h2>
              <div className="flex items-center gap-3">
                {lead.assignee.avatar_url ? (
                  <Image
                    src={lead.assignee.avatar_url}
                    alt={lead.assignee.full_name}
                    width={32} height={32}
                    className="rounded-full object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-violet-600">
                      {lead.assignee.full_name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                  </div>
                )}
                <p className="text-sm font-medium text-gray-700">{lead.assignee.full_name}</p>
              </div>
            </div>
          )}

          {/* Score breakdown */}
          {lead.score_breakdown && typeof lead.score_breakdown === 'object' && !Array.isArray(lead.score_breakdown) && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Desglose del score
              </h2>
              <div className="space-y-1.5">
                {Object.entries(lead.score_breakdown as Record<string, unknown>).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between">
                    <span className="text-xs text-gray-500 capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="text-xs font-semibold text-violet-600">+{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right — seguimiento timeline */}
        <div className="space-y-4">
          <ConsentRecordCard record={consentRecord as any} />
          <AttachmentsBar entityType="lead" entityId={lead.id} />
          <EntityTasksSection entityType="lead" entityId={lead.id} tasks={tasks as any} profiles={profiles as any} currentUserId={user.id} />
          <MeetingsCard meetings={(meetings ?? []) as any} />
          <WhatsAppConversationPanel leadId={lead.id} currentProfileId={user.id} />
          <LeadTimeline leadId={lead.id} activities={(activities ?? []) as any} />
          <EmailThreadList leadEmail={lead.email} threads={emailThreads} />

          {/* Linked company card */}
          {lead.company && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Empresa vinculada
              </h2>
              <div className="flex items-center gap-2.5">
                <Avatar name={lead.company.name} imageUrl={(lead.company as { logo_url?: string | null }).logo_url ?? null} size="md" square />
                <div>
                  <p className="text-sm font-medium text-gray-800">{lead.company.name}</p>
                  {lead.company.domain && (
                    <p className="text-[10px] text-gray-400">{lead.company.domain}</p>
                  )}
                </div>
              </div>
              <Link
                href={`/companies/${lead.company.id}`}
                className="mt-3 inline-flex text-[10px] font-medium text-violet-600 hover:text-violet-700"
              >
                Ver empresa →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
