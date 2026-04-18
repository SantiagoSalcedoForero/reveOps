/**
 * Client-side wrapper para los endpoints del bot (pasan por /api/bot-proxy).
 */

async function botPost<T = Record<string, unknown>>(path: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch('/api/bot-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, ...body }),
  })
  if (!r.ok) {
    const d = await r.json().catch(() => ({}))
    throw new Error((d as { detail?: string }).detail ?? `Error ${r.status}`)
  }
  return r.json() as Promise<T>
}

export async function acceptHandoff(conversationId: string, profileId: string) {
  return botPost('/handoff/accept', { conversation_id: conversationId, agent_profile_id: profileId })
}

export async function sendMessage(conversationId: string, profileId: string, message: string) {
  return botPost('/handoff/message', { conversation_id: conversationId, agent_profile_id: profileId, message })
}

export async function closeChat(conversationId: string, profileId: string, reason: string, sendSurvey = true) {
  return botPost<{ status: string; reason: string; survey_sent: boolean }>(
    '/chat/close',
    { conversation_id: conversationId, agent_profile_id: profileId, reason, send_survey: sendSurvey },
  )
}

export async function reopenChat(conversationId: string, profileId: string, templateName?: string) {
  return botPost<{ status: string; template_sent: boolean }>(
    '/chat/reopen',
    { conversation_id: conversationId, agent_profile_id: profileId, template_name: templateName ?? null },
  )
}

export async function initiateChat(opts: { leadId?: string; contactId?: string; profileId: string; templateName?: string }) {
  return botPost<{ status: string; conversation_id: string; template_sent: boolean }>(
    '/chat/initiate',
    { lead_id: opts.leadId ?? null, contact_id: opts.contactId ?? null, agent_profile_id: opts.profileId, template_name: opts.templateName ?? null },
  )
}

export async function setAgentStatus(profileId: string, isOnline: boolean) {
  return botPost('/agent/status', { profile_id: profileId, is_online: isOnline })
}
