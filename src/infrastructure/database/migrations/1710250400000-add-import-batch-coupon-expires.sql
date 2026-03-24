ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS import_batch UUID,
  ADD COLUMN IF NOT EXISTS coupon_code  VARCHAR(100),
  ADD COLUMN IF NOT EXISTS expires_at   TIMESTAMP WITHOUT TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_offers_import_batch ON offers USING btree (import_batch);
