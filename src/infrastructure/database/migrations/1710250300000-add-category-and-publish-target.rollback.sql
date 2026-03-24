ALTER TABLE offers
  DROP COLUMN IF EXISTS published_at,
  DROP COLUMN IF EXISTS publish_target,
  DROP COLUMN IF EXISTS category;
