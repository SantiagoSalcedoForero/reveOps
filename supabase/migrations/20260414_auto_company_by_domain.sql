-- ============================================================================
-- Auto-asociación de leads a empresas por dominio de email
--
-- Reglas:
--   1. Si el lead ya tiene company_id → no hacer nada
--   2. Si el dominio del email es genérico (gmail, hotmail, etc.) → no crear
--      empresa. Dejar company_name como texto suelto en el lead.
--   3. Si el dominio es corporativo → buscar empresa existente por dominio.
--      Si existe, vincular. Si no, crear empresa nueva con el company_name del
--      form y el dominio del email.
--
-- Esto evita inundar el CRM de empresas basura cuando un lead llena un
-- formulario con correo personal.
-- ============================================================================

-- 1. Quitar cualquier trigger existente relacionado con company-matching
DO $$
DECLARE
  t RECORD;
BEGIN
  FOR t IN
    SELECT DISTINCT trigger_name
    FROM information_schema.triggers
    WHERE event_object_schema = 'public'
      AND event_object_table = 'leads'
      AND (
        trigger_name ILIKE '%company%' OR
        trigger_name ILIKE '%compan%' OR
        action_statement ILIKE '%companies%'
      )
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.leads CASCADE', t.trigger_name);
  END LOOP;
END $$;

-- 2. Función: decide si el dominio es genérico
CREATE OR REPLACE FUNCTION public.is_generic_email_domain(domain TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN lower(domain) = ANY (ARRAY[
    'gmail.com','googlemail.com',
    'hotmail.com','hotmail.es','hotmail.co','hotmail.co.uk',
    'outlook.com','outlook.es','outlook.co',
    'live.com','live.com.mx','live.com.co',
    'yahoo.com','yahoo.es','yahoo.com.mx','yahoo.com.co',
    'icloud.com','me.com','mac.com',
    'aol.com',
    'proton.me','protonmail.com','pm.me',
    'msn.com','ymail.com',
    'yandex.com','yandex.ru',
    'gmx.com','mail.com',
    'zoho.com',
    'duck.com','tutanota.com','fastmail.com'
  ]);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3. Función trigger: asocia/crea empresa por dominio corporativo
CREATE OR REPLACE FUNCTION public.leads_auto_company_by_domain()
RETURNS TRIGGER AS $$
DECLARE
  email_domain TEXT;
  existing_company_id UUID;
  new_company_name TEXT;
BEGIN
  -- Si ya viene con company_id asignado, respetarlo
  IF NEW.company_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Sin email válido, no podemos hacer nada
  IF NEW.email IS NULL OR position('@' in NEW.email) = 0 THEN
    RETURN NEW;
  END IF;

  email_domain := lower(split_part(NEW.email, '@', 2));

  -- Dominio genérico: NO crear empresa, dejar company_name como texto
  IF public.is_generic_email_domain(email_domain) THEN
    RETURN NEW;
  END IF;

  -- Dominio corporativo: buscar empresa existente por dominio
  SELECT id INTO existing_company_id
  FROM public.companies
  WHERE lower(domain) = email_domain
    AND (deleted_at IS NULL)
  LIMIT 1;

  -- No existe → crear
  IF existing_company_id IS NULL THEN
    new_company_name := COALESCE(NULLIF(trim(NEW.company_name), ''), initcap(split_part(email_domain, '.', 1)));
    INSERT INTO public.companies (name, domain)
    VALUES (new_company_name, email_domain)
    RETURNING id INTO existing_company_id;
  END IF;

  NEW.company_id := existing_company_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Instalar el trigger (BEFORE INSERT para poder mutar NEW.company_id)
DROP TRIGGER IF EXISTS trg_leads_auto_company_by_domain ON public.leads;
CREATE TRIGGER trg_leads_auto_company_by_domain
  BEFORE INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.leads_auto_company_by_domain();
