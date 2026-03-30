ALTER TABLE publish_queue ADD COLUMN IF NOT EXISTS meta_post_id VARCHAR(255);
CREATE INDEX IF NOT EXISTS idx_publish_queue_meta_post_id ON publish_queue (meta_post_id);
