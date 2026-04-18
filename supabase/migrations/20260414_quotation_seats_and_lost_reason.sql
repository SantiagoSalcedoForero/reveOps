-- Usuarios cotizados en la cotización (principalmente útil para suscripciones SaaS)
ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS seats INTEGER;

-- Razón de pérdida: sin respuesta por más de 3 meses (aplicable a cualquier etapa activa)
INSERT INTO public.pipeline_lost_reasons (reason, stage)
SELECT 'Sin respuesta por más de 3 meses', s::deal_stage
FROM unnest(ARRAY['quotation','client_analysis','poc','selected','vendor_creation','signing']::text[]) AS s
WHERE NOT EXISTS (
  SELECT 1 FROM public.pipeline_lost_reasons
  WHERE reason = 'Sin respuesta por más de 3 meses' AND stage = s::deal_stage
);
