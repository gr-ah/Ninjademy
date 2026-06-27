-- Track when questions were first served to the client so the answer route
-- can reject submissions that arrive suspiciously fast (< 1500ms).
ALTER TABLE public.session_questions ADD COLUMN served_at TIMESTAMPTZ;
