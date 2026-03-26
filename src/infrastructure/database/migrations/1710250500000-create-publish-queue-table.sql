-- Migration: create publish_queue table
-- Timestamp: 1710250500000

@"
CREATE TABLE IF NOT EXISTS publish_queue (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id        UUID NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  creation_id     VARCHAR(255),
  status          VARCHAR(30) NOT NULL DEFAULT 'PENDING_UPLOAD',
  video_url       TEXT,
  caption         TEXT,
  error_log       TEXT,
  attempts        INTEGER NOT NULL DEFAULT 0,
  last_checked_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publish_queue_status ON publish_queue (status);
CREATE INDEX IF NOT EXISTS idx_publish_queue_offer_id ON publish_queue (offer_id);
"@ | Set-Content src/infrastructure/database/migrations/1710250500000-create-publish-queue-table.sql -Encoding UTF8