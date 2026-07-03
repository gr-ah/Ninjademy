-- Drop 'system' from the theme preference — removes OS-tracking complexity
-- (matchMedia listeners on web, useColorScheme on mobile) for a simple
-- light/dark switch. Backfill existing 'system' rows to 'dark', matching the
-- previous SSR/cold-start fallback.
UPDATE public.users SET theme = 'dark' WHERE theme = 'system';

ALTER TABLE public.users
  ALTER COLUMN theme SET DEFAULT 'dark';

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_theme_check;

ALTER TABLE public.users
  ADD CONSTRAINT users_theme_check CHECK (theme IN ('light', 'dark'));
