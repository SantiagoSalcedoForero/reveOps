-- ============================================================================
-- Consentimiento implícito de WhatsApp.
--
-- Cuando un lead nos escribe por WhatsApp está iniciando el contacto y nos
-- autoriza implícitamente a manejar sus datos personales. Creamos un consent
-- record automáticamente para cumplir con Ley 1581 / GDPR y tener evidencia.
--
-- Trigger en whatsapp_conversations:
--   - Cuando aparece un lead_id (INSERT o UPDATE) y todavía no hay consent
--     con source='whatsapp' para ese lead → crear consent_record.
--
-- Consent record generado:
--   consent_version   = 'whatsapp-implicit-v1'
--   source            = 'whatsapp'
--   accepted_privacy_policy / data_processing / marketing = true
--   email             = lead.email, o wa_phone_number si no hay email
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_whatsapp_consent()
RETURNS TRIGGER AS $$
DECLARE
  lead_email TEXT;
BEGIN
  IF NEW.lead_id IS NULL THEN RETURN NEW; END IF;

  IF EXISTS (
    SELECT 1 FROM public.consent_records
    WHERE lead_id = NEW.lead_id AND source = 'whatsapp'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT email INTO lead_email FROM public.leads WHERE id = NEW.lead_id;
  IF lead_email IS NULL OR lead_email = '' THEN
    lead_email := NEW.wa_phone_number;
  END IF;

  INSERT INTO public.consent_records (
    lead_id, email, consent_version, consent_text_hash,
    accepted_privacy_policy, accepted_data_processing, accepted_marketing,
    source, page_url
  ) VALUES (
    NEW.lead_id,
    lead_email,
    'whatsapp-implicit-v1',
    '',
    true, true, true,
    'whatsapp',
    NULL
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_whatsapp_auto_consent ON public.whatsapp_conversations;
CREATE TRIGGER trg_whatsapp_auto_consent
  AFTER INSERT OR UPDATE OF lead_id ON public.whatsapp_conversations
  FOR EACH ROW
  WHEN (NEW.lead_id IS NOT NULL)
  EXECUTE FUNCTION public.auto_whatsapp_consent();

-- Backfill: consent implícito para conversaciones existentes con lead vinculado
INSERT INTO public.consent_records (
  lead_id, email, consent_version, consent_text_hash,
  accepted_privacy_policy, accepted_data_processing, accepted_marketing,
  source, created_at
)
SELECT
  c.lead_id,
  COALESCE(NULLIF(l.email, ''), c.wa_phone_number),
  'whatsapp-implicit-v1',
  '',
  true, true, true,
  'whatsapp',
  c.started_at
FROM public.whatsapp_conversations c
LEFT JOIN public.leads l ON l.id = c.lead_id
WHERE c.lead_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.consent_records r
    WHERE r.lead_id = c.lead_id AND r.source = 'whatsapp'
  );
