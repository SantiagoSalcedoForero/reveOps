-- Soft-delete support: deleted_at column on main entities
ALTER TABLE leads      ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE contacts   ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE companies  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE deals      ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Recycle bin / recovery table
CREATE TABLE IF NOT EXISTS deleted_entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,   -- 'lead' | 'contact' | 'company' | 'deal'
  entity_id UUID NOT NULL,
  entity_name TEXT,
  snapshot JSONB,
  cascade_ids JSONB,           -- related entity ids that were also soft-deleted
  deleted_by UUID REFERENCES profiles(id),
  deleted_at TIMESTAMPTZ DEFAULT now(),
  restored_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_deleted_entities_type ON deleted_entities(entity_type);
CREATE INDEX IF NOT EXISTS idx_deleted_entities_deleted_at ON deleted_entities(deleted_at DESC);
