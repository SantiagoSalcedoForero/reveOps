-- Lead Scoring columns for Verifty CRM
-- Inputs del scoring (seleccionados por el usuario o el bot)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS numero_trabajadores TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS nivel_riesgo_arl TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS numero_contratistas TEXT;

-- Outputs del scoring (calculados automáticamente)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS lead_classification TEXT DEFAULT 'NO_CALIFICA';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS score_calculated_at TIMESTAMPTZ;
