-- ============================================================================
-- Backfill deal_stage_history: para cada trato existente, asegura que haya
-- una fila por cada etapa desde 'quotation' hasta la etapa actual del trato.
--
-- - Si la fila ya existe, no la toca.
-- - Las filas faltantes se crean con entered_at = deal.created_at
--   (el usuario las edita manualmente desde la UI).
-- - La fila de la etapa ACTUAL deja exited_at en NULL (sigue activa).
-- - Las filas de etapas PASADAS dejan exited_at = entered_at (1d mínimo)
--   para que aparezcan cerradas hasta que se editen.
-- ============================================================================

DO $$
DECLARE
  d RECORD;
  stages TEXT[] := ARRAY['quotation','client_analysis','poc','selected','vendor_creation','signing','paid'];
  current_idx INT;
  i INT;
  s TEXT;
BEGIN
  FOR d IN
    SELECT id, stage, created_at
    FROM public.deals
    WHERE COALESCE(deleted_at::text, '') = ''
  LOOP
    current_idx := array_position(stages, d.stage::TEXT);
    IF current_idx IS NULL THEN CONTINUE; END IF;

    FOR i IN 1..current_idx LOOP
      s := stages[i];
      IF NOT EXISTS (
        SELECT 1 FROM public.deal_stage_history
        WHERE deal_id = d.id AND stage::TEXT = s
      ) THEN
        INSERT INTO public.deal_stage_history (deal_id, stage, entered_at, exited_at)
        VALUES (
          d.id,
          s::deal_stage,
          d.created_at,
          CASE WHEN i < current_idx THEN d.created_at ELSE NULL END
        );
      END IF;
    END LOOP;
  END LOOP;
END $$;
