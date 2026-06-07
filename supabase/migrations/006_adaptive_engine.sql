ALTER TABLE public.subject_levels
  ADD COLUMN consecutive_correct integer NOT NULL DEFAULT 0;
