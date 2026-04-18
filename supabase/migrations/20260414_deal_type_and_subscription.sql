-- ============================================================================
-- Tipo de trato + suscripción en deals y companies
--
-- - deal_type: qué tipo de negocio es (suscripción SaaS, implementación, etc.)
-- - Si deal_type = 'subscription', se habilitan los campos de período +
--   fechas de inicio/fin. Cuando el trato cierra en 'paid', esas fechas se
--   copian a la empresa y se crea una tarea de renovación al dueño del trato.
-- ============================================================================

-- deals
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS deal_type              TEXT DEFAULT 'other'
    CHECK (deal_type IN ('subscription','implementation','consulting','other')),
  ADD COLUMN IF NOT EXISTS subscription_period    TEXT
    CHECK (subscription_period IN ('quarterly','semiannual','annual','biannual','triennial')),
  ADD COLUMN IF NOT EXISTS subscription_start_date DATE,
  ADD COLUMN IF NOT EXISTS subscription_end_date   DATE;

-- companies
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS subscription_period     TEXT
    CHECK (subscription_period IN ('quarterly','semiannual','annual','biannual','triennial')),
  ADD COLUMN IF NOT EXISTS subscription_start_date DATE,
  ADD COLUMN IF NOT EXISTS subscription_end_date   DATE,
  ADD COLUMN IF NOT EXISTS subscription_deal_id    UUID REFERENCES public.deals(id) ON DELETE SET NULL;
