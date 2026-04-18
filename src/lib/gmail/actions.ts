'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail } from '@/lib/google/gmail'
import { getCurrentUserGoogleToken } from '@/lib/google/tokens'
import { matchEmailToEntities } from '@/lib/gmail/sync'

async function admin() {
  try { return createAdminClient() } catch { return await createClient() }
}

export async function sendEmailFromCRM(params: {
  to: string
  subject: string
  body: string
  threadId?: string | null   // gmail thread id to reply
}): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' }

  const token = await getCurrentUserGoogleToken()
  if (!token) return { error: 'Google Gmail no conectado' }

  try {
    const sent = await sendEmail(token, {
      to: params.to,
      subject: params.subject,
      body: params.body,
      threadId: params.threadId ?? undefined,
    })

    const client: any = await admin()

    // Match email to entities
    const match = await matchEmailToEntities([params.to], client)

    // Upsert thread
    let emailThreadId: string | null = null
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existing } = await (client.from('email_threads') as any)
      .select('id').eq('gmail_thread_id', sent.threadId).single()

    if (existing) {
      emailThreadId = existing.id
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client.from('email_threads') as any)
        .update({
          message_count: (await client.from('email_messages').select('id', { count: 'exact', head: true }).eq('thread_id', existing.id)).count ?? 0,
          last_message_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq('id', existing.id)
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: inserted } = await (client.from('email_threads') as any)
        .insert({
          gmail_thread_id: sent.threadId,
          subject: params.subject,
          participant_emails: [params.to, user.email],
          message_count: 1,
          last_message_at: new Date().toISOString(),
          lead_id: match.leadId,
          contact_id: match.contactId,
          company_id: match.companyId,
          deal_id: match.dealId,
        })
        .select('id')
        .single()
      emailThreadId = inserted?.id ?? null
    }

    // Insert message
    if (emailThreadId) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client.from('email_messages') as any).insert({
        thread_id: emailThreadId,
        gmail_message_id: sent.id,
        from_email: user.email,
        to_emails: [params.to],
        cc_emails: [],
        subject: params.subject,
        snippet: params.body.slice(0, 200),
        body_text: params.body,
        direction: 'outbound',
        sender_profile_id: user.id,
        sent_at: new Date().toISOString(),
      })

      // Activity
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client.from('activities') as any).insert({
        activity_type: 'email_sent',
        lead_id: match.leadId,
        contact_id: match.contactId,
        company_id: match.companyId,
        deal_id: match.dealId,
        title: params.subject || '(sin asunto)',
        description: params.body.slice(0, 200),
        performed_by: user.id,
        is_bot_activity: false,
        occurred_at: new Date().toISOString(),
      })
    }

    if (match.leadId)    revalidatePath(`/leads/${match.leadId}`)
    if (match.contactId) revalidatePath(`/contacts/${match.contactId}`)

    return { error: null }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Error al enviar email' }
  }
}

export async function triggerGmailSync(): Promise<{ synced: number; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { synced: 0, error: 'No autenticado' }

  const token = await getCurrentUserGoogleToken()
  if (!token) return { synced: 0, error: 'Google no conectado' }

  const { syncEmailsForProfile } = await import('@/lib/gmail/sync')
  const result = await syncEmailsForProfile(user.id, token, user.email ?? '')

  revalidatePath('/calendar')
  return result
}
