-- Fix: auto-company trigger fails due to RLS when called from non-admin client
-- SECURITY DEFINER makes the function run as the DB owner, bypassing RLS

CREATE OR REPLACE FUNCTION public.leads_auto_company_by_domain()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  email_domain TEXT;
  existing_company_id UUID;
  new_company_name TEXT;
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

  -- 1. Check by domain
  SELECT id INTO existing_company_id
  FROM public.companies
  WHERE lower(domain) = email_domain AND deleted_at IS NULL
  LIMIT 1;

  -- 2. If not found by domain, check by name
  IF existing_company_id IS NULL THEN
    new_company_name := COALESCE(NULLIF(trim(NEW.company_name), ''), initcap(split_part(email_domain, '.', 1)));
    SELECT id INTO existing_company_id
    FROM public.companies
    WHERE lower(name) = lower(new_company_name) AND deleted_at IS NULL
    LIMIT 1;

    IF existing_company_id IS NOT NULL THEN
      UPDATE public.companies SET domain = email_domain
      WHERE id = existing_company_id AND domain IS NULL;
    END IF;
  END IF;

  -- 3. Still not found → create new
  IF existing_company_id IS NULL THEN
    INSERT INTO public.companies (name, domain)
    VALUES (new_company_name, email_domain)
    RETURNING id INTO existing_company_id;
  END IF;

  NEW.company_id := existing_company_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Also fix the dedup trigger
CREATE OR REPLACE FUNCTION public.leads_dedup_trigger()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_id UUID;
  normalized_phone TEXT;
BEGIN
  -- Check by email
  IF NEW.email IS NOT NULL THEN
    SELECT id INTO existing_id
    FROM public.leads
    WHERE lower(email) = lower(NEW.email) AND deleted_at IS NULL
    LIMIT 1;
  END IF;

  -- Check by phone if no email match
  IF existing_id IS NULL AND NEW.phone IS NOT NULL THEN
    normalized_phone := regexp_replace(NEW.phone, '[^0-9+]', '', 'g');
    IF length(normalized_phone) >= 10 THEN
      SELECT id INTO existing_id
      FROM public.leads
      WHERE regexp_replace(phone, '[^0-9+]', '', 'g') = normalized_phone
        AND deleted_at IS NULL
      LIMIT 1;
    END IF;
  END IF;

  IF existing_id IS NOT NULL THEN
    -- Update only NULL fields on the existing lead
    UPDATE public.leads SET
      first_name = COALESCE(leads.first_name, NEW.first_name),
      last_name = COALESCE(leads.last_name, NEW.last_name),
      company_name = COALESCE(leads.company_name, NEW.company_name),
      job_title = COALESCE(leads.job_title, NEW.job_title),
      industry = COALESCE(leads.industry, NEW.industry),
      phone = COALESCE(leads.phone, NEW.phone),
      email = COALESCE(leads.email, NEW.email),
      updated_at = now()
    WHERE id = existing_id;
    -- Prevent the insert by returning NULL
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
