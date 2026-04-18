-- Avatar/logo columns for leads, contacts, and companies
ALTER TABLE leads ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS logo_url TEXT;
