import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Avatar } from '@/components/ui/avatar'
import { EditableAvatar } from '@/components/ui/editable-avatar'
import { DeleteEntityButton } from '@/components/ui/delete-entity-button'
import { EntityTasksSection } from '@/components/tasks/entity-tasks-section'
import { getTasksForEntity } from '@/lib/tasks/actions'
import { getAssignableProfiles } from '@/lib/users/queries'
import { Timeline } from '@/components/ui/timeline'
import { CompanyEditor } from './_components/company-editor'
import { formatDate, formatCOP } from '@/lib/utils/time'
import { ArrowLeft, Globe, MapPin, Users, Briefcase } from 'lucide-react'

interface CompanyData {
  id: string
  name: string
  industry: string | null
  size_range: string | null
  city: string | null
  website: string | null
  nit: string | null
  notes: string | null
  auto_created: boolean
  created_at: string
  logo_url: string | null
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-lg font-bold text-gray-900 mt-0.5">{value}</p>
    </div>
  )
}

export default async function CompanyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: companyRaw } = await supabase
    .from('companies')
    .select('id, name, industry, size_range, city, website, nit, notes, auto_created, created_at, logo_url')
    .eq('id', id)
    .single()

  if (!companyRaw) notFound()
  const company = companyRaw as unknown as CompanyData

  // Contacts
  const { data: contacts } = await supabase
    .from('contacts')
    .select('id, first_name, last_name, job_title, email, is_primary_contact')
    .eq('company_id', id)
    .order('is_primary_contact', { ascending: false })
    .limit(20)

  // Deals
  const { data: deals } = await supabase
    .from('deals')
    .select('id, name, stage, current_value_cop, currency, created_at')
    .eq('company_id', id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(20)

  // Leads vinculados a la empresa — solo los que NO fueron convertidos a contacto
  const { data: leads } = await supabase
    .from('leads')
    .select('id, first_name, last_name, email, phone, score, lead_classification, status, source, created_at')
    .eq('company_id', id)
    .is('deleted_at', null)
    .neq('status', 'converted')
    .order('created_at', { ascending: false })
    .limit(30)

  // Unified timeline: company activities + contact activities + deal activities
  const contactIds = (contacts ?? []).map((c: any) => c.id)
  const dealIds    = (deals ?? []).map((d: any) => d.id)

  let activityQuery = supabase
    .from('activities')
    .select('id, activity_type, title, description, is_bot_activity, occurred_at, performer:profiles!performed_by(full_name)')
    .order('occurred_at', { ascending: false })
    .limit(60)

  // Build OR filter
  const orParts: string[] = [`company_id.eq.${id}`]
  if (contactIds.length) orParts.push(...contactIds.map(cid => `contact_id.eq.${cid}`))
  if (dealIds.length)    orParts.push(...dealIds.map(did => `deal_id.eq.${did}`))
  activityQuery = activityQuery.or(orParts.join(','))

  const { data: activities } = await activityQuery

  const tasks = await getTasksForEntity('company', id)
  const profiles = await getAssignableProfiles()

  // Metrics
  const totalDeals     = (deals ?? []).length
  const totalAmount    = (deals ?? []).reduce((s: number, d: any) => s + (d.current_value_cop ?? 0), 0)
  const totalContacts  = (contacts ?? []).length

  return (
    <div className="p-5 lg:p-7 max-w-6xl mx-auto">
      <Link href="/companies" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 mb-5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Empresas
      </Link>

      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 mb-4 flex items-center gap-4">
        <EditableAvatar entityType="company" entityId={id} name={company.name} imageUrl={company.logo_url} size="lg" square />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-bold text-gray-900">{company.name}</h1>
            {company.auto_created && (
              <span className="text-[9px] font-semibold px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-full">Auto-creada</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            {company.industry && (
              <span className="flex items-center gap-1 text-xs text-gray-500"><Briefcase className="w-3 h-3" />{company.industry}</span>
            )}
            {company.city && (
              <span className="flex items-center gap-1 text-xs text-gray-500"><MapPin className="w-3 h-3" />{company.city}</span>
            )}
            {company.size_range && (
              <span className="flex items-center gap-1 text-xs text-gray-500"><Users className="w-3 h-3" />{company.size_range} empleados</span>
            )}
            {company.website && (
              <a href={company.website} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-violet-600 hover:underline">
                <Globe className="w-3 h-3" />{company.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>
        <div className="text-[10px] text-gray-400 whitespace-nowrap hidden sm:block">
          Creada {formatDate(company.created_at)}
        </div>
        <DeleteEntityButton entityType="company" entityId={id} entityName={company.name} redirectTo="/companies" allowCascade variant="icon" />
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MetricCard label="Contactos"   value={String(totalContacts)} />
        <MetricCard label="Tratos"      value={String(totalDeals)} />
        <MetricCard label="Valor total" value={totalAmount > 0 ? formatCOP(totalAmount) : '—'} />
        <MetricCard label="NIT"         value={company.nit ?? '—'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Contacts */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Contactos ({totalContacts})</p>
              <Link href={`/contacts/new?company_id=${id}`} className="text-[10px] text-violet-600 hover:underline">+ Agregar</Link>
            </div>
            {!contacts?.length ? (
              <p className="text-xs text-gray-400">Sin contactos registrados</p>
            ) : (
              <ul className="space-y-2">
                {(contacts as any[]).map(c => {
                  const name = [c.first_name, c.last_name].filter(Boolean).join(' ')
                  return (
                    <li key={c.id}>
                      <Link href={`/contacts/${c.id}`} className="flex items-center gap-2.5 hover:bg-gray-50 rounded-lg px-2 py-1.5 -mx-2 transition-colors">
                        <Avatar name={name} size="sm" />
                        <div>
                          <p className="text-xs font-medium text-gray-800">{name}
                            {c.is_primary_contact && <span className="ml-1.5 text-[9px] text-violet-500">Principal</span>}
                          </p>
                          {c.job_title && <p className="text-[10px] text-gray-400">{c.job_title}</p>}
                        </div>
                        {c.email && <span className="ml-auto text-[10px] text-gray-400 hidden sm:block">{c.email}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Leads */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Leads ({(leads ?? []).length})</p>
              <Link href={`/leads/new?company_id=${id}`} className="text-[10px] text-violet-600 hover:underline">+ Agregar</Link>
            </div>
            {!leads?.length ? (
              <p className="text-xs text-gray-400">Sin leads registrados</p>
            ) : (
              <ul className="space-y-2">
                {(leads as any[]).map(l => {
                  const name = [l.first_name, l.last_name].filter(Boolean).join(' ') || l.email || 'Sin nombre'
                  return (
                    <li key={l.id}>
                      <Link href={`/leads/${l.id}`} className="flex items-center gap-2.5 hover:bg-gray-50 rounded-lg px-2 py-1.5 -mx-2 transition-colors">
                        <Avatar name={name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-gray-800 truncate">{name}</p>
                          {l.email && <p className="text-[10px] text-gray-400 truncate">{l.email}</p>}
                        </div>
                        {l.lead_classification && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${
                            l.lead_classification === 'VIP'         ? 'bg-emerald-50 text-emerald-700' :
                            l.lead_classification === 'CALIFICADO'  ? 'bg-violet-50 text-violet-700' :
                            l.lead_classification === 'TIBIO'       ? 'bg-amber-50 text-amber-700' :
                                                                      'bg-gray-50 text-gray-500'
                          }`}>
                            {l.lead_classification}
                          </span>
                        )}
                        {typeof l.score === 'number' && (
                          <span className="text-[10px] text-gray-400 shrink-0">{l.score}/15</span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Deals */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Tratos ({totalDeals})</p>
              <Link href={`/pipeline/new?company_id=${id}`} className="text-[10px] text-violet-600 hover:underline">+ Crear trato</Link>
            </div>
            {!deals?.length ? (
              <p className="text-xs text-gray-400">Sin tratos registrados</p>
            ) : (
              <ul className="space-y-1.5">
                {(deals as any[]).map(d => (
                  <li key={d.id}>
                    <Link href={`/pipeline/${d.id}`} className="flex items-center gap-3 text-xs hover:bg-gray-50 rounded-lg px-1 py-1 -mx-1 transition-colors">
                      <span className="flex-1 font-medium text-gray-800 truncate">{d.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 font-medium shrink-0">{d.stage}</span>
                      {d.current_value_cop > 0 && <span className="text-gray-700 font-medium shrink-0">{formatCOP(d.current_value_cop)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Tasks */}
          <EntityTasksSection entityType="company" entityId={id} tasks={tasks as any} profiles={profiles as any} currentUserId={user.id} />

          {/* Timeline */}
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-4">Actividad unificada</p>
            <Timeline activities={(activities ?? []) as any} />
          </div>
        </div>

        {/* Right column — Editor */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-4">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Editar empresa</p>
            <CompanyEditor
              companyId={id}
              initial={{
                name:       company.name,
                industry:   company.industry,
                size_range: company.size_range,
                city:       company.city,
                country:    (company as any).country ?? null,
                website:    company.website,
                nit:        company.nit,
                notes:      company.notes as string | null,
                created_at: (company as any).created_at ?? null,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
