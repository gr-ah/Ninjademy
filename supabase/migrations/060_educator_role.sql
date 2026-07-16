-- Add 'educator' to the user_role enum. Must be its own migration — Postgres
-- forbids referencing a newly added enum value in the same transaction it
-- was added in, so nothing later in this same file may cast to it.
ALTER TYPE user_role ADD VALUE 'educator';
