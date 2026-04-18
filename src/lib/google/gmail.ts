const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1'

async function gmailFetch(accessToken: string, path: string, init?: RequestInit) {
  const res = await fetch(`${GMAIL_API}${path}`, {
    ...init,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Gmail API ${res.status}: ${text}`)
  }
  return res.json()
}

export interface GmailMessage {
  id: string
  threadId: string
  from: string
  to: string[]
  cc: string[]
  subject: string
  snippet: string
  body: string
  sentAt: string  // ISO
  labelIds: string[]
}

function decodeBase64Url(s: string): string {
  try {
    const normalized = s.replace(/-/g, '+').replace(/_/g, '/')
    // atob is available in Node 16+
    return Buffer.from(normalized, 'base64').toString('utf-8')
  } catch {
    return ''
  }
}

function extractTextPlain(payload: any): string {
  if (!payload) return ''
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data)
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const text = extractTextPlain(part)
      if (text) return text
    }
  }
  return ''
}

function getHeader(headers: any[], name: string): string {
  const h = headers?.find((h: any) => h.name.toLowerCase() === name.toLowerCase())
  return h?.value ?? ''
}

function parseEmails(value: string): string[] {
  if (!value) return []
  // naive parse: "Name <email>" or "email", comma-separated
  return value.split(',').map(s => {
    const m = s.match(/<([^>]+)>/)
    return (m ? m[1] : s).trim()
  }).filter(Boolean)
}

export async function listRecentThreads(accessToken: string, maxResults = 50): Promise<string[]> {
  const json = await gmailFetch(accessToken, `/users/me/threads?maxResults=${maxResults}`)
  return (json.threads ?? []).map((t: any) => t.id as string)
}

export async function getThread(accessToken: string, threadId: string): Promise<GmailMessage[]> {
  const json = await gmailFetch(accessToken, `/users/me/threads/${threadId}?format=full`)
  const messages = (json.messages ?? []) as any[]

  return messages.map(m => {
    const headers = m.payload?.headers ?? []
    const from = getHeader(headers, 'From')
    const to = parseEmails(getHeader(headers, 'To'))
    const cc = parseEmails(getHeader(headers, 'Cc'))
    const subject = getHeader(headers, 'Subject')
    const dateHeader = getHeader(headers, 'Date')

    const fromParsed = parseEmails(from)[0] ?? from

    return {
      id: m.id,
      threadId: m.threadId,
      from: fromParsed,
      to, cc,
      subject,
      snippet: m.snippet ?? '',
      body: extractTextPlain(m.payload),
      sentAt: dateHeader ? new Date(dateHeader).toISOString() : new Date(Number(m.internalDate)).toISOString(),
      labelIds: m.labelIds ?? [],
    } as GmailMessage
  })
}

export async function sendEmail(
  accessToken: string,
  params: { to: string; subject: string; body: string; threadId?: string; cc?: string },
): Promise<{ id: string; threadId: string }> {
  const { to, subject, body, threadId, cc } = params

  const lines = [
    `To: ${to}`,
    cc ? `Cc: ${cc}` : '',
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ].filter(Boolean).join('\r\n')

  const raw = Buffer.from(lines, 'utf-8').toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

  const payload: any = { raw }
  if (threadId) payload.threadId = threadId

  const json = await gmailFetch(accessToken, '/users/me/messages/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return { id: json.id, threadId: json.threadId }
}
