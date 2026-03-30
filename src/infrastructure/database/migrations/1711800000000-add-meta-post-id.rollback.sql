DROP INDEX IF EXISTS idx_publish_queue_meta_post_id;
ALTER TABLE publish_queue DROP COLUMN IF EXISTS meta_post_id;
