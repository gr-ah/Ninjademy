-- Auto-close sessions with no activity in the last 24 hours.
-- Requires pg_cron extension (available on Supabase Pro+).
-- If pg_cron is unavailable, run the UPDATE manually or via a Supabase Edge Function.

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
  'close-idle-sessions',
  '0 * * * *',
  $$
  UPDATE public.game_sessions gs
  SET ended_at = now()
  WHERE gs.ended_at IS NULL
    AND gs.started_at < now() - interval '24 hours'
    AND NOT EXISTS (
      SELECT 1 FROM public.session_questions sq
      WHERE sq.session_id = gs.id
        AND sq.answered_at > now() - interval '24 hours'
    );
  $$
);
