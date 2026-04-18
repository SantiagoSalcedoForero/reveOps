-- ============================================================================
-- Items de cotización (líneas que componen el valor de un trato).
--
-- Tipos:
--   - subscription_saas  → Fee recurrente SaaS principal (máx 1 por trato)
--   - addon_monthly      → Addon mensual (pueden ser varios)
--   - setup              → Pago único de puesta en marcha
--   - implementation     → Pago único de implementación
--   - customization      → Pago único de personalización
--   - other              → Cualquier otro pago único
--
-- ARR = sum(subscription_saas × factor→anual) + sum(addon_monthly × 12)
-- MRR = ARR / 12
-- Revenue = sum(todos los items de deals en 'paid' en el período)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.quotation_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id        UUID REFERENCES public.quotations(id) ON DELETE CASCADE,
  deal_id             UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  item_type           TEXT NOT NULL CHECK (item_type IN (
    'subscription_saas','addon_monthly','setup','implementation','customization','other'
  )),
  amount_cop          NUMERIC NOT NULL DEFAULT 0,
  amount_usd          NUMERIC,
  currency            TEXT NOT NULL DEFAULT 'COP' CHECK (currency IN ('COP','USD')),
  subscription_period TEXT CHECK (subscription_period IN (
    'quarterly','semiannual','annual','biannual','triennial'
  )),
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quotation_items_deal      ON public.quotation_items(deal_id);
CREATE INDEX IF NOT EXISTS idx_quotation_items_quotation ON public.quotation_items(quotation_id);
CREATE INDEX IF NOT EXISTS idx_quotation_items_type      ON public.quotation_items(item_type);

-- Backfill: para cada quotation existente, crear un item "legacy" con su monto
INSERT INTO public.quotation_items (quotation_id, deal_id, name, item_type, amount_cop, amount_usd, currency)
SELECT
  q.id,
  q.deal_id,
  'Cotización base',
  'other',
  COALESCE(q.amount_cop, 0),
  q.amount_usd,
  COALESCE(q.currency, 'COP')
FROM public.quotations q
WHERE NOT EXISTS (
  SELECT 1 FROM public.quotation_items qi WHERE qi.quotation_id = q.id
);
