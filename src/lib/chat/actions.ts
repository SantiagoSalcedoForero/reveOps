'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function markConversationAccepted(conversationId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  try { admin = createAdminClient() } catch { admin = await createClient() }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (admin.from('whatsapp_conversations') as any)
    .update({
      agent_accepted_at: new Date().toISOString(),
      lost_at: null,
    })
    .eq('id', conversationId)
    .is('agent_accepted_at', null)

  revalidatePath('/chats')
}
