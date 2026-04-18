-- ============================================================================
-- Auto-asignar logo a empresas usando Google Favicon API.
-- URL determinística: no requiere fetch, siempre resuelve.
--
-- Se aplica en dos momentos:
-- 1. Trigger auto-company por dominio (cuando se crea empresa desde lead)
-- 2. Backfill para empresas existentes con dominio pero sin logo
-- ============================================================================

-- Actualizar el trigger existente para que también asigne logo_url
CREATE OR REPLACE FUNCTION public.leads_auto_company_by_domain()
RETURNS TRIGGER AS $$
DECLARE
  email_domain TEXT;
  existing_company_id UUID;
  new_company_name TEXT;
  logo TEXT;
BEGIN
  IF NEW.company_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.email IS NULL OR position('@' in NEW.email) = 0 THEN
    RETURN NEW;
  END IF;

  email_domain := lower(split_part(NEW.email, '@', 2));

  IF public.is_generic_email_domain(email_domain) THEN
    RETURN NEW;
  END IF;

  SELECT id INTO existing_company_id
  FROM public.companies
  WHERE lower(domain) = email_domain
    AND (deleted_at IS NULL)
  LIMIT 1;

  IF existing_company_id IS NULL THEN
    new_company_name := COALESCE(NULLIF(trim(NEW.company_name), ''), initcap(split_part(email_domain, '.', 1)));
    logo := 'https://www.google.com/s2/favicons?domain=' || email_domain || '&sz=128';
    INSERT INTO public.companies (name, domain, logo_url)
    VALUES (new_company_name, email_domain, logo)
    RETURNING id INTO existing_company_id;
  END IF;

  NEW.company_id := existing_company_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Backfill: empresas con dominio pero sin logo
UPDATE public.companies
SET logo_url = 'https://www.google.com/s2/favicons?domain=' || domain || '&sz=128'
WHERE domain IS NOT NULL
  AND domain != ''
  AND (logo_url IS NULL OR logo_url = '')
  AND deleted_at IS NULL;
