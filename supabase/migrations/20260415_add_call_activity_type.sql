-- Agregar tipo 'call' al enum activity_type
ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'call';
