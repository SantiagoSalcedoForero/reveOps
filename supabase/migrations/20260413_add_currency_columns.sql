-- Currency support for deals and quotations
ALTER TABLE deals ADD COLUMN IF NOT EXISTS closed_value_usd NUMERIC;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS closed_value_cop NUMERIC;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS exchange_rate_at_close NUMERIC;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'COP';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS amount_usd NUMERIC;
