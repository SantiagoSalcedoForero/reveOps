-- Lead attribution: how/where/who created the lead + extra fields from website forms
ALTER TABLE leads ADD COLUMN IF NOT EXISTS sector              TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS city                TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS main_need           TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS professional_role   TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS created_via         TEXT DEFAULT 'manual';
   -- Values: 'manual' | 'website_form' | 'whatsapp_bot' | 'api'
ALTER TABLE leads ADD COLUMN IF NOT EXISTS created_via_form    TEXT;
   -- e.g. 'agendar-demo', 'cta-software-sst', 'recurso:nombre-doc'
ALTER TABLE leads ADD COLUMN IF NOT EXISTS created_via_url     TEXT;
   -- Full URL where the form was filled
ALTER TABLE leads ADD COLUMN IF NOT EXISTS created_by_user_id  UUID REFERENCES profiles(id);
   -- Who created it (only set when created_via = 'manual')
ALTER TABLE leads ADD COLUMN IF NOT EXISTS demo_scheduled_at   TIMESTAMPTZ;

-- ─── Tasks module ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title               TEXT NOT NULL,
  description         TEXT,
  due_date            TIMESTAMPTZ,
  priority            TEXT NOT NULL DEFAULT 'medium',
    -- 'low' | 'medium' | 'high' | 'urgent'
  status              TEXT NOT NULL DEFAULT 'pending',
    -- 'pending' | 'in_progress' | 'completed' | 'cancelled'
  task_type           TEXT,
    -- 'call' | 'email' | 'meeting' | 'follow_up' | 'review' | 'other'
  related_lead_id     UUID REFERENCES leads(id)     ON DELETE CASCADE,
  related_contact_id  UUID REFERENCES contacts(id)  ON DELETE CASCADE,
  related_company_id  UUID REFERENCES companies(id) ON DELETE CASCADE,
  related_deal_id     UUID REFERENCES deals(id)     ON DELETE CASCADE,
  assigned_to         UUID REFERENCES profiles(id),
  created_by          UUID REFERENCES profiles(id),
  auto_generated      BOOLEAN DEFAULT false,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now(),
  completed_at        TIMESTAMPTZ,
  deleted_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_tasks_status      ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date    ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_lead        ON tasks(related_lead_id);
CREATE INDEX IF NOT EXISTS idx_tasks_contact     ON tasks(related_contact_id);
CREATE INDEX IF NOT EXISTS idx_tasks_company     ON tasks(related_company_id);
CREATE INDEX IF NOT EXISTS idx_tasks_deal        ON tasks(related_deal_id);

-- API key for the public lead endpoint (used by website forms)
CREATE TABLE IF NOT EXISTS api_keys (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  key_hash    TEXT NOT NULL UNIQUE,    -- bcrypt or sha256 hash
  scopes      TEXT[] DEFAULT '{}',     -- e.g. ['leads:create']
  is_active   BOOLEAN DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT now(),
  last_used_at TIMESTAMPTZ
);
