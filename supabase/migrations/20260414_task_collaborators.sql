-- Colaboradores invitados a una tarea (además del assigned_to).
-- El assigned_to sigue siendo el dueño principal.
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS collaborator_ids UUID[] DEFAULT '{}'::UUID[];

CREATE INDEX IF NOT EXISTS idx_tasks_collaborator_ids ON public.tasks USING GIN (collaborator_ids);
