-- Theme preference: per-user light/dark mode choice, synced across devices.
-- 'system' follows the OS setting. The existing "users: own row" policy
-- (for all using auth.uid() = id) already covers updates to this column.
ALTER TABLE public.users
  ADD COLUMN theme TEXT NOT NULL DEFAULT 'system'
  CHECK (theme IN ('system', 'light', 'dark'));
