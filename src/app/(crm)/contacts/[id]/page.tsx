import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getAssignableProfiles } from '@/lib/users/queries'
import { Avatar } from '@/components/ui/avatar'
import { EditableAvatar } from '@/components/ui/editable-avatar'
import { DeleteEntityButton } from '@/components/ui/delete-entity-button'
import { EntityTasksSection } from '@/components/tasks/entity-tasks-section'
import { getTasksForEntity } from '@/lib/tasks/actions'
import { ConsentRecordCard } from '@/components/leads/consent-record-card'
import { AttachmentsBar } from '@/components/ui/attachments-bar'
import { ContactEditor } from './_components/contact-editor'
import { ContactTimeline } from './_components/contact-timeline'
import { InitiateChatButton } from '@/components/whatsapp/initiate-chat-button'
import { MeetingsCard } from '@/components/meetings/meetings-card'
import { formatDate } from '@/lib/utils/time'
import { Building2, Calendar, ArrowLeft } from 'lucide-react'

interface ContactData {
  id: string
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  job_title: string | null
  department: string | null
  is_primary_contact: boolean
  created_at: string
  notes: string | null
  company_id: string | null
  lead_id: string | null
  avatar_url: string | null
  company: { id: string; name: string; industry: string | null } | null
  assignee: { id: string; full_name: string; avatar_url: string | null } | null
  origin_lead: { id: string; status: string; source: string | null; score: number | null } | null
}

export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: contactRaw }, profiles] = await Promise.all([
    supabase
      .from('contacts')
      .select(`
        id, first_name, last_name, email, phone, job_title, department,
        is_primary_contact, created_at, notes, company_id, assigned_to, lead_id, avatar_url,
        company:companies!company_id(id, name, industry, logo_url),
        assignee:profiles!assigned_to(id, full_name, avatar_url),
        origin_lead:leads!lead_id(id, status, source, score)
      `)
      .eq('id', id)
      .single(),
    getAssignableProfiles(),
  ])

  if (!contactRaw) notFound()
  const contact = contactRaw as unknown as ContactData

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: activitiesRaw } = await (supabase.from('activities') as any)
    .select('id, activity_type, title, description, is_bot_activity, occurred_at, metadata, performer:profiles!performed_by(full_name)')
    .eq('contact_id', id)
    .order('occurred_at', { ascending: false })
    .limit(50)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: emailMessages } = await (supabase.from('email_messages') as any)
    .select('id, from_email, to_emails, subject, body_text, snippet, sent_at, thread:email_threads!thread_id(contact_id)')
    .order('sent_at', { ascending: false })
    .limit(50)

  const activities = ((activitiesRaw ?? []) as any[]).map(a => {
    if (a.activity_type !== 'email_sent' && a.activity_type !== 'email_received') return a
    const matching = ((emailMessages ?? []) as any[])
      .filter(m => m.thread?.contact_id === id)
      .reduce<any>((best, m) => {
        const diff = Math.abs(new Date(m.sent_at).getTime() - new Date(a.occurred_at).getTime())
        if (!best || diff < best._diff) return { ...m, _diff: diff }
        return best
      }, null)
    return { ...a, email_message: matching }
  })

  const tasks = await getTasksForEntity('contact', id)

  // Calendar events linked to this contact
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: meetings } = await (supabase.from('calendar_events') as any)
    .select('id, title, start_time, end_time, meet_link, status, google_event_id, outcome, outcome_notes')
    .eq('contact_id', id)
    .order('start_time', { ascending: false })

  // Most recent consent record matched by contact_id OR by email
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: consentRecord } = await (supabase.from('consent_records') as any)
    .select('*')
    .or(`contact_id.eq.${id}${contact.email ? `,email.ilike.${contact.email.toLowerCase()}` : ''}`)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ')

  return (
    <div className="p-5 lg:p-7 max-w-5xl mx-auto">
      {/* Back */}
      <Link href="/contacts" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 mb-5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Contactos
      </Link>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 mb-4 flex items-center gap-4">
        <EditableAvatar entityType="contact" entityId={id} name={fullName} imageUrl={contact.avatar_url} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-bold text-gray-900">{fullName}</h1>
            {contact.is_primary_contact && (
              <span className="text-[9px] font-semibold px-1.5 py-0.5 bg-violet-50 text-violet-600 rounded-full">
                Contacto principal
              </span>
            )}
            {(contact as any).score != null && (
              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                (contact as any).lead_classification === 'VIP' ? 'bg-emerald-50 text-emerald-700' :
                (contact as any).lead_classification === 'CALIFICADO' ? 'bg-violet-50 text-violet-700' :
                (contact as any).lead_classification === 'TIBIO' ? 'bg-amber-50 text-amber-700' :
                'bg-gray-100 text-gray-500'
              }`}>
                Score {(contact as any).score}/15 · {(contact as any).lead_classification ?? '—'}
              </span>
            )}
          </div>
          {contact.job_title && (
            <p className="text-xs text-gray-500 mt-0.5">{contact.job_title}{contact.department ? ` · ${contact.department}` : ''}</p>
          )}
          {contact.company && (
            <Link href={`/companies/${contact.company.id}`} className="text-xs text-violet-600 hover:underline mt-0.5 inline-flex items-center gap-1">
              <Building2 className="w-3 h-3" />
              {contact.company.name}
            </Link>
          )}
        </div>
        <div className="text-[10px] text-gray-400 whitespace-nowrap hidden sm:block">
          Creado {formatDate(contact.created_at)}
        </div>
        <InitiateChatButton contactId={id} profileId={user.id} />
        <DeleteEntityButton entityType="contact" entityId={id} entityName={fullName} redirectTo="/contacts" variant="icon" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Info — inline editable */}
          <ContactEditor
            contact={{
              id:                 contact.id,
              first_name:         contact.first_name,
              last_name:          contact.last_name,
              email:              contact.email,
              phone:              contact.phone,
              job_title:          contact.job_title,
              department:         contact.department,
              is_primary_contact: contact.is_primary_contact,
              assigned_to:        (contact as any).assigned_to ?? null,
              company_id:         contact.company_id,
              company:            contact.company ? { id: contact.company.id, name: contact.company.name } : null,
              created_at:         contact.created_at,
            }}
            profiles={profiles}
          />

          {/* Created date */}
          <div className="px-5 py-2 text-[10px] text-gray-400 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            Creado {formatDate(contact.created_at)}
          </div>

          {/* Seguimiento — timeline with add form */}
          <ConsentRecordCard record={consentRecord as any} />
          <AttachmentsBar entityType="contact" entityId={id} />
          <MeetingsCard meetings={(meetings ?? []) as any} />
          <EntityTasksSection entityType="contact" entityId={id} tasks={tasks as any} profiles={profiles as any} currentUserId={user.id} />
          <ContactTimeline contactId={id} activities={(activities ?? []) as any} />
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Company card */}
          {contact.company && (
            <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Empresa</p>
              <div className="flex items-center gap-2.5">
                <Avatar name={contact.company.name} imageUrl={(contact.company as { logo_url?: string | null }).logo_url ?? null} size="sm" square />
                <div>
                  <Link href={`/companies/${contact.company.id}`} className="text-xs font-medium text-violet-600 hover:underline">
                    {contact.company.name}
                  </Link>
                  {(contact.company as any).industry && (
                    <p className="text-[10px] text-gray-400">{(contact.company as any).industry}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Origin lead card */}
          {contact.origin_lead && (
            <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Lead de origen</p>
              <Link href={`/leads/${(contact.origin_lead as any).id}`} className="text-xs text-violet-600 hover:underline">
                Ver lead →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
