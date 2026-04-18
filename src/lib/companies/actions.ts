'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

const CompanySchema = z.object({
  name:        z.string().min(1, 'El nombre es requerido').max(200),
  domain:      z.string().max(200).nullish().transform(v => v || null),
  industry:    z.string().max(100).nullish().transform(v => v ?? null),
  size_range:  z.string().max(50).nullish().transform(v => v ?? null),
  country:     z.string().max(100).nullish().transform(v => v ?? null),
  city:        z.string().max(100).nullish().transform(v => v ?? null),
  website:     z.union([
    z.string().url('URL inválida'),
    z.literal(''),
    z.null(),
  ]).transform(v => v || null).nullish().transform(v => v ?? null),
  nit:         z.string().max(30).nullish().transform(v => v ?? null),
  notes:       z.string().nullish().transform(v => v ?? null),
  assigned_to: z.string().uuid().nullish().transform(v => v ?? null),
  created_at:  z.string().nullish().transform(v => v ?? null),
})

export type CompanyFormData = z.input<typeof CompanySchema>
export type CompanyActionResult = { errors: Record<string, string> } | { errors: null }

export async function searchCompanies(
  query: string
): Promise<{ id: string; name: string; industry: string | null }[]> {
  if (!query || query.length < 2) return []
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase.from('companies') as any)
    .select('id, name, industry')
    .ilike('name', `%${query}%`)
    .limit(8)
  return (data ?? []) as { id: string; name: string; industry: string | null }[]
}

export async function updateCompany(
  companyId: string,
  data: CompanyFormData
): Promise<CompanyActionResult> {
  const parsed = CompanySchema.safeParse(data)
  if (!parsed.success) {
    const errors: Record<string, string> = {}
    parsed.error.issues.forEach(e => { errors[String(e.path[0])] = e.message })
    return { errors }
  }

  const supabase = await createClient()
  const { created_at, ...rest } = parsed.data
  const manualCreatedAt = created_at && !Number.isNaN(Date.parse(created_at))
    ? new Date(created_at).toISOString() : null

  // Auto-logo si cambió el dominio: solo si no tiene logo subido manualmente (Supabase Storage)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: current } = await (supabase.from('companies') as any)
    .select('logo_url, domain').eq('id', companyId).single()
  const isManualLogo = current?.logo_url?.includes('supabase.co/storage')
  const domainChanged = rest.domain && rest.domain !== current?.domain
  const autoLogo = domainChanged && !isManualLogo && rest.domain
    ? `https://www.google.com/s2/favicons?domain=${rest.domain}&sz=128`
    : null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('companies') as any)
    .update({
      ...rest,
      ...(manualCreatedAt ? { created_at: manualCreatedAt } : {}),
      ...(autoLogo ? { logo_url: autoLogo } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', companyId)

  if (error) return { errors: { _: error.message } }

  revalidatePath(`/companies/${companyId}`)
  revalidatePath('/companies')
  return { errors: null }
}

export async function checkDuplicateCompany(
  name: string, nit?: string | null, domain?: string | null
): Promise<{ id: string; name: string; nit: string | null } | null> {
  const supabase = await createClient()

  // Check by NIT first (exact match)
  if (nit) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from('companies') as any)
      .select('id, name, nit').eq('nit', nit).is('deleted_at', null).limit(1)
    if (data?.[0]) return data[0]
  }

  // Check by domain (exact match)
  if (domain) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from('companies') as any)
      .select('id, name, nit').eq('domain', domain).is('deleted_at', null).limit(1)
    if (data?.[0]) return data[0]
  }

  // Check by name (case-insensitive exact match)
  if (name) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase.from('companies') as any)
      .select('id, name, nit').ilike('name', name).is('deleted_at', null).limit(1)
    if (data?.[0]) return data[0]
  }

  return null
}

export async function createCompany(data: CompanyFormData): Promise<CompanyActionResult & { id?: string }> {
  const parsed = CompanySchema.safeParse(data)
  if (!parsed.success) {
    const errors: Record<string, string> = {}
    parsed.error.issues.forEach(e => { errors[String(e.path[0])] = e.message })
    return { errors }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { errors: { _: 'No autenticado' } }

  const { created_at, ...rest } = parsed.data

  // Dedup: check NIT, domain, or exact name match
  const existing = await checkDuplicateCompany(rest.name, rest.nit, rest.domain)
  if (existing) {
    return { errors: { name: `Ya existe la empresa "${existing.name}"${existing.nit ? ` (NIT: ${existing.nit})` : ''}` } }
  }

  const manualCreatedAt = created_at && !Number.isNaN(Date.parse(created_at)) ? new Date(created_at).toISOString() : null

  const autoLogo = rest.domain && !rest.domain.includes('gmail') && !rest.domain.includes('hotmail')
    ? `https://www.google.com/s2/favicons?domain=${rest.domain}&sz=128`
    : null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: company, error } = await (supabase.from('companies') as any)
    .insert({ ...rest, created_by: user.id, auto_created: false, ...(manualCreatedAt ? { created_at: manualCreatedAt } : {}), ...(autoLogo ? { logo_url: autoLogo } : {}) })
    .select('id')
    .single()

  if (error) return { errors: { _: error.message } }

  revalidatePath('/companies')
  return { errors: null, id: company.id }
}
