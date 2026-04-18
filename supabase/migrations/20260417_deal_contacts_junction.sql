CREATE TABLE IF NOT EXISTS public.deal_contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id    UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(deal_id, contact_id)
);
CREATE INDEX IF NOT EXISTS idx_deal_contacts_deal ON public.deal_contacts(deal_id);
CREATE INDEX IF NOT EXISTS idx_deal_contacts_contact ON public.deal_contacts(contact_id);

-- Backfill: migrar primary_contact_id
INSERT INTO public.deal_contacts (deal_id, contact_id)
SELECT id, primary_contact_id FROM public.deals
WHERE primary_contact_id IS NOT NULL
ON CONFLICT (deal_id, contact_id) DO NOTHING;
