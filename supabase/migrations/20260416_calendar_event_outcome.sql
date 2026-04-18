ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS outcome TEXT
    CHECK (outcome IN ('completed','rejected_by_verifty','rejected_by_lead','no_show'));
