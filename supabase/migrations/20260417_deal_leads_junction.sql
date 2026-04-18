-- ============================================================================
-- Tabla junction para vincular múltiples leads a un trato.
-- El lead más antiguo (por created_at) se usa como inicio del ciclo de venta.
-- deals.lead_id sigue existiendo como "lead principal" para retrocompatibilidad.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.deal_leads (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id    UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  lead_id    UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(deal_id, lead_id)
);

CREATE INDEX IF NOT EXISTS idx_deal_leads_deal ON public.deal_leads(deal_id);
CREATE INDEX IF NOT EXISTS idx_deal_leads_lead ON public.deal_leads(lead_id);

-- Backfill: migrar deals.lead_id existentes a deal_leads
INSERT INTO public.deal_leads (deal_id, lead_id)
SELECT id, lead_id FROM public.deals
WHERE lead_id IS NOT NULL
ON CONFLICT (deal_id, lead_id) DO NOTHING;
