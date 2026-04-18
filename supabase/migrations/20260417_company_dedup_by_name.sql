-- Improve auto-company trigger: also check by name before creating
-- This prevents duplicates when a company was created manually without domain

CREATE OR REPLACE FUNCTION public.leads_auto_company_by_domain()
RETURNS TRIGGER AS $$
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

  -- 2. If not found by domain, check by name (case-insensitive)
  IF existing_company_id IS NULL THEN
    new_company_name := COALESCE(NULLIF(trim(NEW.company_name), ''), initcap(split_part(email_domain, '.', 1)));
    SELECT id INTO existing_company_id
    FROM public.companies
    WHERE lower(name) = lower(new_company_name) AND deleted_at IS NULL
    LIMIT 1;

    -- If found by name, also set domain on that company if missing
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
