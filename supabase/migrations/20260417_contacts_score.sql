ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS score INTEGER,
  ADD COLUMN IF NOT EXISTS lead_classification TEXT;

-- Backfill: copiar score de leads convertidos a sus contactos
UPDATE public.contacts c
SET score = l.score, lead_classification = l.lead_classification
FROM public.leads l
WHERE l.status = 'converted'
  AND l.email IS NOT NULL
  AND lower(l.email) = lower(c.email)
  AND c.score IS NULL;
