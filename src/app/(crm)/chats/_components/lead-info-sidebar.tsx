'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { InboxConvo } from './inbox-layout'
import { User, Building2, Target, FileText, ExternalLink } from 'lucide-react'

type LeadInfo = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  company_name: string | null
  score: number | null
  lead_classification: string | null
  status: string
  main_need: string | null
  numero_trabajadores: string | null
  industry: string | null
}

export function LeadInfoSidebar({ leadId, conversation: c }: { leadId: string; conversation: InboxConvo }) {
  const [lead, setLead] = useState<LeadInfo | null>(null)
  const supabase = createClient()

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(supabase.from('leads') as any)
      .select('id, first_name, last_name, email, phone, company_name, score, lead_classification, status, main_need, numero_trabajadores, industry')
      .eq('id', leadId)
      .single()
      .then(({ data }: { data: LeadInfo | null }) => { if (data) setLead(data) })
  }, [leadId, supabase])

  if (!lead) return null
  const name = [lead.first_name, lead.last_name].filter(Boolean).join(' ') || lead.email || '—'

  return (
    <div className="w-72 border-l border-gray-200 bg-white shrink-0 overflow-y-auto p-4 space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <User className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Lead</p>
        </div>
        <p className="text-sm font-medium text-gray-900">{name}</p>
        {lead.email && <p className="text-[10px] text-gray-500">{lead.email}</p>}
        {lead.phone && <p className="text-[10px] text-gray-500">{lead.phone}</p>}
        <Link href={`/leads/${lead.id}`} className="text-[10px] text-violet-600 hover:underline inline-flex items-center gap-0.5 mt-1">
          Ver lead <ExternalLink className="w-2.5 h-2.5" />
        </Link>
      </div>

      {lead.company_name && (
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="w-3 h-3 text-gray-400" />
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Empresa</p>
          </div>
          <p className="text-xs text-gray-700">{lead.company_name}</p>
          {lead.numero_trabajadores && <p className="text-[10px] text-gray-500">{lead.numero_trabajadores} empleados</p>}
          {lead.industry && <p className="text-[10px] text-gray-500">{lead.industry}</p>}
        </div>
      )}

      {(lead.score != null || lead.lead_classification) && (
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-3 h-3 text-gray-400" />
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Scoring</p>
          </div>
          <div className="flex items-center gap-2">
            {lead.score != null && <span className="text-xs font-bold text-gray-700">{lead.score}/15</span>}
            {lead.lead_classification && (
              <span className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
                lead.lead_classification === 'VIP' ? 'bg-emerald-50 text-emerald-700' :
                lead.lead_classification === 'CALIFICADO' ? 'bg-violet-50 text-violet-700' :
                lead.lead_classification === 'TIBIO' ? 'bg-amber-50 text-amber-700' :
                'bg-gray-100 text-gray-500'
              }`}>
                {lead.lead_classification}
              </span>
            )}
          </div>
          {lead.main_need && <p className="text-[10px] text-gray-500 mt-1">{lead.main_need}</p>}
        </div>
      )}

      {c.template_slug && (
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText className="w-3 h-3 text-gray-400" />
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Plantilla descargada</p>
          </div>
          <p className="text-xs text-gray-700">{c.template_title || c.template_slug}</p>
        </div>
      )}

      {c.context && typeof c.context === 'object' && (
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Contexto del bot</p>
          <pre className="text-[9px] text-gray-500 bg-gray-50 rounded p-2 overflow-x-auto whitespace-pre-wrap">
            {JSON.stringify(c.context, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
