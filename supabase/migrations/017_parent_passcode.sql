-- Parent passcode: hashed 4-digit PIN stored on the parent's users row.
-- Only parents set this; children and admins leave it null.
ALTER TABLE public.users
  ADD COLUMN passcode_hash TEXT DEFAULT NULL;
