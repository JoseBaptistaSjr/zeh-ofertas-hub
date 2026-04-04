ALTER TABLE offers ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_offers_is_featured ON offers (is_featured);
