-- Add coding to subject enum
-- NOTE: must be committed alone before the value can be referenced in DML
ALTER TYPE subject ADD VALUE IF NOT EXISTS 'coding';
