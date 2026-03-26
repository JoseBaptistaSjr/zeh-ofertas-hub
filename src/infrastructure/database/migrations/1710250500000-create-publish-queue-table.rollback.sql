-- Rollback: create publish_queue table
-- Timestamp: 1710250500000

@"
DROP INDEX IF EXISTS idx_publish_queue_offer_id;
DROP INDEX IF EXISTS idx_publish_queue_status;
DROP TABLE IF EXISTS publish_queue;
"@ | Set-Content src/infrastructure/database/migrations/1710250500000-create-publish-queue-table.rollback.sql -Encoding UTF8