import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { TeamManager } from './_components/team-manager'
import { PipelineConfig } from './_components/pipeline-config'
import { RoutingConfig } from './_components/routing-config'
import { RevenueTargetsForm } from './_components/revenue-targets-form'
import { UsersManager } from './_components/users-manager'

export default async function AdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Use admin client to bypass RLS on all admin queries
  const adminClient = (() => { try { return createAdminClient() } catch { return supabase } })()

  // Load all admin data in parallel
  const [
    { data: profilesRaw },
    { data: stageProbsRaw },
    { data: lostReasonsRaw },
    { data: routingConfigRaw },
    { data: routingMembersRaw },
    { data: targetsRaw },
  ] = await Promise.all([
    (adminClient.from('profiles') as any).select('id, full_name, email, avatar_url, role, scheduling_enabled, scheduling_window_start, scheduling_window_end, scheduling_days, created_at').order('full_name'),
    (supabase.from('stage_probabilities') as any).select('stage, probability').order('stage'),
    (supabase.from('pipeline_lost_reasons') as any).select('id, stage, reason, is_active, sort_order').order('stage').order('sort_order'),
    (supabase.from('routing_config') as any).select('*').limit(1).single().then((r: any) => r.error ? { data: null } : r),
    (supabase.from('routing_members') as any).select('profile_id, is_active'),
    (supabase.from('revenue_targets') as any).select('year, month, target_cop').eq('year', new Date().getFullYear()),
  ])

  // Auth users list for invite/pending detection (graceful fallback)
  let authUsers: { id: string; email: string; last_sign_in_at: string | null; created_at: string }[] = []
  try {
    const { data } = await adminClient.auth.admin.listUsers({ perPage: 200 })
    authUsers = (data?.users ?? []).map((u: any) => ({
      id: u.id,
      email: u.email ?? '',
      last_sign_in_at: u.last_sign_in_at ?? null,
      created_at: u.created_at,
    }))
  } catch { /* service role key not configured */ }

  const currentYear = new Date().getFullYear()

  return (
    <div className="p-5 lg:p-7 max-w-5xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Administración</h1>
          <p className="text-xs text-gray-500 mt-0.5">Configuración del equipo y del sistema comercial</p>
        </div>
        <div className="flex gap-2">
          <a href="/admin/consent" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            🛡️ Consentimientos
          </a>
          <a href="/admin/trash" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            🗑️ Papelera
          </a>
        </div>
      </div>

      <div className="space-y-6">
        <UsersManager
          profiles={(profilesRaw ?? []) as any[]}
          authUsers={authUsers}
          currentUserId={user.id}
          isAdmin={true}
        />
        <TeamManager profiles={(profilesRaw ?? []) as any[]} />
        <PipelineConfig
          stageProbs={(stageProbsRaw ?? []) as any[]}
          lostReasons={(lostReasonsRaw ?? []) as any[]}
        />
        <RoutingConfig
          config={(routingConfigRaw as any) ?? null}
          members={(routingMembersRaw ?? []) as any[]}
          profiles={(profilesRaw ?? []) as any[]}
        />
        <RevenueTargetsForm
          currentYear={currentYear}
          existing={(targetsRaw ?? []) as any[]}
        />
      </div>
    </div>
  )
}
