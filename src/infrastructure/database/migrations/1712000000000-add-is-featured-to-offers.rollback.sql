DROP INDEX IF EXISTS idx_offers_is_featured;
ALTER TABLE offers DROP COLUMN IF EXISTS is_featured;
