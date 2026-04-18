-- ============================================================================
-- Deduplica leads al insertar: si ya existe uno con el mismo email O phone
-- (no borrado), ACTUALIZA solo los campos NULL del existente y cancela la
-- inserción. Así no importa si el lead llega del website, del bot, de la
-- API pública o de cualquier otra fuente — nunca se duplica.
--
-- Regla: "no sobreescribir datos que ya existen, solo rellenar lo vacío".
-- ============================================================================

CREATE OR REPLACE FUNCTION public.leads_dedup_before_insert()
RETURNS TRIGGER AS $$
DECLARE
  existing_id UUID;
  norm_email  TEXT;
  norm_phone  TEXT;
BEGIN
  norm_email := lower(trim(NEW.email));
  -- Normalizar: quitar +, espacios, guiones; reducir 5757→57 (doble código país)
  norm_phone := regexp_replace(COALESCE(NEW.phone, ''), '[^0-9]', '', 'g');
  -- Si empieza con 5757... → quitar el 57 extra
  IF norm_phone LIKE '5757%' THEN
    norm_phone := substring(norm_phone from 3);
  END IF;
  -- Si empieza con 57 y tiene ≥12 dígitos → es colombiano con código
  -- Si no tiene 57 al inicio y tiene 10 dígitos → agregar 57
  IF length(norm_phone) = 10 AND norm_phone NOT LIKE '57%' THEN
    norm_phone := '57' || norm_phone;
  END IF;

  -- Buscar por email primero (más confiable), luego por phone
  IF norm_email IS NOT NULL AND norm_email != '' THEN
    SELECT id INTO existing_id
    FROM public.leads
    WHERE lower(trim(email)) = norm_email AND deleted_at IS NULL
    LIMIT 1;
  END IF;

  IF existing_id IS NULL AND norm_phone != '' AND length(norm_phone) >= 10 THEN
    SELECT id INTO existing_id
    FROM public.leads
    WHERE (
      CASE
        WHEN regexp_replace(COALESCE(phone,''), '[^0-9]','','g') LIKE '5757%'
          THEN substring(regexp_replace(COALESCE(phone,''), '[^0-9]','','g') from 3)
        WHEN length(regexp_replace(COALESCE(phone,''), '[^0-9]','','g')) = 10
          THEN '57' || regexp_replace(COALESCE(phone,''), '[^0-9]','','g')
        ELSE regexp_replace(COALESCE(phone,''), '[^0-9]','','g')
      END
    ) = norm_phone
      AND deleted_at IS NULL
    LIMIT 1;
  END IF;

  IF existing_id IS NOT NULL THEN
    -- Actualizar SOLO campos NULL del lead existente (no pisar lo que ya tiene)
    UPDATE public.leads SET
      first_name         = COALESCE(first_name,         NEW.first_name),
      last_name          = COALESCE(last_name,          NEW.last_name),
      email              = COALESCE(NULLIF(email, ''),   NEW.email),
      phone              = COALESCE(NULLIF(phone, ''),   NEW.phone),
      company_name       = COALESCE(company_name,       NEW.company_name),
      job_title          = COALESCE(job_title,          NEW.job_title),
      industry           = COALESCE(industry,           NEW.industry),
      sector             = COALESCE(sector,             NEW.sector),
      city               = COALESCE(city,               NEW.city),
      numero_trabajadores= COALESCE(numero_trabajadores,NEW.numero_trabajadores),
      nivel_riesgo_arl   = COALESCE(nivel_riesgo_arl,  NEW.nivel_riesgo_arl),
      numero_contratistas= COALESCE(numero_contratistas,NEW.numero_contratistas),
      professional_role  = COALESCE(professional_role,  NEW.professional_role),
      main_need          = COALESCE(main_need,          NEW.main_need),
      utm_source         = COALESCE(utm_source,         NEW.utm_source),
      utm_medium         = COALESCE(utm_medium,         NEW.utm_medium),
      utm_campaign       = COALESCE(utm_campaign,       NEW.utm_campaign),
      detected_source    = COALESCE(detected_source,    NEW.detected_source),
      referrer           = COALESCE(referrer,           NEW.referrer),
      updated_at         = now()
    WHERE id = existing_id;

    -- Cancelar la inserción (no crear fila duplicada)
    RETURN NULL;
  END IF;

  -- No existe duplicado → insertar normalmente
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_leads_dedup ON public.leads;
CREATE TRIGGER trg_leads_dedup
  BEFORE INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.leads_dedup_before_insert();
