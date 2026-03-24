DROP INDEX IF EXISTS idx_offers_import_batch;

ALTER TABLE offers
  DROP COLUMN IF EXISTS expires_at,
  DROP COLUMN IF EXISTS coupon_code,
  DROP COLUMN IF EXISTS import_batch;
