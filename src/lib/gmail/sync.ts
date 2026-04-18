import { createAdminClient } from '@/lib/supabase/admin'
import { listRecentThreads, getThread } from '@/lib/google/gmail'

interface MatchResult {
  leadId: string | null
  contactId: string | null
  companyId: string | null
  dealId: string | null
}

export async function matchEmailToEntities(emails: string[], client: any): Promise<MatchResult> {
  if (emails.length === 0) return { leadId: null, contactId: null, companyId: null, dealId: null }

  // Build case-insensitive OR filter (ilike matches any case variant)
  const orFilter = emails.map(e => `email.ilike.${e.toLowerCase()}`).join(',')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: leads } = await (client.from('leads') as any)
    .select('id, company_id').or(orFilter).is('deleted_at', null).limit(1)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: contacts } = await (client.from('contacts') as any)
    .select('id, company_id').or(orFilter).is('deleted_at', null).limit(1)

  const lead = leads?.[0]
  const contact = contacts?.[0]
  const companyId = contact?.company_id ?? lead?.company_id ?? null

  let dealId: string | null = null
  if (companyId) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: deals } = await (client.from('deals') as any)
      .select('id').eq('company_id', companyId).is('deleted_at', null)
      .not('stage', 'in', '("paid","lost")')
      .order('created_at', { ascending: false }).limit(1)
    dealId = deals?.[0]?.id ?? null
  }

  return {
    leadId: lead?.id ?? null,
    contactId: contact?.id ?? null,
    companyId,
    dealId,
  }
}

export async function syncEmailsForProfile(
  profileId: string,
  accessToken: string,
  profileEmail: string,
): Promise<{ synced: number; error: string | null }> {
  let admin: ReturnType<typeof createAdminClient>
  try { admin = createAdminClient() } catch { return { synced: 0, error: 'No admin client' } }
  const client: any = admin

  try {
    const threadIds = await listRecentThreads(accessToken, 50)
    let synced = 0

    for (const threadId of threadIds) {
      const messages = await getThread(accessToken, threadId)
      if (messages.length === 0) continue

      // Collect all participant emails
      const participantSet = new Set<string>()
      for (const m of messages) {
        participantSet.add(m.from.toLowerCase())
        m.to.forEach(e => participantSet.add(e.toLowerCase()))
        m.cc.forEach(e => participantSet.add(e.toLowerCase()))
      }
      const externalEmails = Array.from(participantSet).filter(e => e !== profileEmail.toLowerCase())

      if (externalEmails.length === 0) continue

      // Match
      const match = await matchEmailToEntities(externalEmails, client)
      if (!match.leadId && !match.contactId) continue  // skip threads not linked

      const last = messages[messages.length - 1]

      // Upsert thread
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: existing } = await (client.from('email_threads') as any)
        .select('id').eq('gmail_thread_id', threadId).single()

      let emailThreadId: string
      if (existing) {
        emailThreadId = existing.id
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client.from('email_threads') as any)
          .update({
            subject: messages[0].subject,
            participant_emails: Array.from(participantSet),
            message_count: messages.length,
            last_message_at: last.sentAt,
            lead_id: match.leadId,
            contact_id: match.contactId,
            company_id: match.companyId,
            deal_id: match.dealId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: inserted } = await (client.from('email_threads') as any)
          .insert({
            gmail_thread_id: threadId,
            subject: messages[0].subject,
            participant_emails: Array.from(participantSet),
            message_count: messages.length,
            last_message_at: last.sentAt,
            lead_id: match.leadId,
            contact_id: match.contactId,
            company_id: match.companyId,
            deal_id: match.dealId,
          })
          .select('id')
          .single()
        emailThreadId = inserted.id
      }

      // Upsert messages
      for (const m of messages) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: existingMsg } = await (client.from('email_messages') as any)
          .select('id').eq('gmail_message_id', m.id).single()
        if (existingMsg) continue

        const direction = m.from.toLowerCase() === profileEmail.toLowerCase() ? 'outbound' : 'inbound'

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client.from('email_messages') as any).insert({
          thread_id: emailThreadId,
          gmail_message_id: m.id,
          from_email: m.from,
          to_emails: m.to,
          cc_emails: m.cc,
          subject: m.subject,
          snippet: m.snippet,
          body_text: m.body.slice(0, 50000),  // cap body size
          direction,
          sender_profile_id: direction === 'outbound' ? profileId : null,
          sent_at: m.sentAt,
        })

        // Activity
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client.from('activities') as any).insert({
          activity_type: direction === 'outbound' ? 'email_sent' : 'email_received',
          lead_id: match.leadId,
          contact_id: match.contactId,
          company_id: match.companyId,
          deal_id: match.dealId,
          title: m.subject || '(sin asunto)',
          description: m.snippet,
          performed_by: direction === 'outbound' ? profileId : null,
          is_bot_activity: false,
          occurred_at: m.sentAt,
        })
      }

      synced++
    }

    return { synced, error: null }
  } catch (e) {
    return { synced: 0, error: e instanceof Error ? e.message : 'Error sincronizando' }
  }
}
