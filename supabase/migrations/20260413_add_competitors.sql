-- Competitors table
CREATE TABLE IF NOT EXISTS competitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  website TEXT,
  specialties TEXT[] DEFAULT '{}',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Link lost deals to competitors
ALTER TABLE deals ADD COLUMN IF NOT EXISTS lost_to_competitor_id UUID REFERENCES competitors(id);
ALTER TABLE deals ADD COLUMN IF NOT EXISTS competitor_price NUMERIC;
