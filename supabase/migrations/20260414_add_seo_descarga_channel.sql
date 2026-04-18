-- Añade el canal "SEO Descarga" al enum acquisition_channel
-- Se usa cuando un visitante descarga un recurso (PDF, formato) desde /recursos
ALTER TYPE acquisition_channel ADD VALUE IF NOT EXISTS 'seo_descarga';
