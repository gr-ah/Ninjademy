-- Add position column to preserve original question order within a session
ALTER TABLE public.session_questions ADD COLUMN position INTEGER;

CREATE INDEX ON public.session_questions (session_id, position);
