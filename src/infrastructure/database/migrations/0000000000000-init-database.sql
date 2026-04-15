-- =============================================
-- Zeh Ofertas Hub — Init Database
-- Consolidação de todas as migrations
-- Executar em banco vazio para setup inicial
-- =============================================


-- ─────────────────────────────────────────────
-- 1. Tabela users
-- (fonte: 1710250100000-create-users-table.sql)
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email      VARCHAR(255) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  name       VARCHAR(255),
  push_token VARCHAR(255),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users USING btree (email);


-- ─────────────────────────────────────────────
-- 2. Tabela offers (completa — todas as colunas)
-- Fontes: 1710250000000 + 1710250200000
--       + 1710250300000 + 1710250400000
--       + 1710250600000
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS offers (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  title            VARCHAR(255)  NOT NULL,
  description      TEXT,
  original_price   DECIMAL(10,2) NOT NULL,
  discounted_price DECIMAL(10,2) NOT NULL,
  link             TEXT          NOT NULL,
  image_url        TEXT,
  store            VARCHAR(50)   NOT NULL,
  status           VARCHAR(50)   NOT NULL,
  clicks           INTEGER       NOT NULL DEFAULT 0,
  user_id          UUID          REFERENCES users(id),
  category         VARCHAR(50)   NOT NULL DEFAULT 'OTHER',
  publish_target   VARCHAR(20)   NOT NULL DEFAULT 'APP_ONLY',
  published_at     TIMESTAMPTZ,
  import_batch     UUID,
  coupon_code      VARCHAR(100),
  expires_at       TIMESTAMP WITHOUT TIME ZONE,
  video_url        TEXT,
  is_featured      BOOLEAN       NOT NULL DEFAULT false,
  reports_count    INTEGER       NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Indexes da offers
-- (fonte: 1710250400000-add-import-batch-coupon-expires.sql)
CREATE INDEX IF NOT EXISTS idx_offers_import_batch ON offers USING btree (import_batch);
-- (fonte: 1712000000000-add-is-featured-to-offers.sql)
CREATE INDEX IF NOT EXISTS idx_offers_is_featured ON offers (is_featured);


-- ─────────────────────────────────────────────
-- 3. Tabela publish_queue (completa — todas as colunas)
-- Fontes: 1710250500000-create-publish-queue-table.sql
--       + 1711800000000-add-meta-post-id.sql
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS publish_queue (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id        UUID        NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  creation_id     VARCHAR(255),
  status          VARCHAR(30) NOT NULL DEFAULT 'PENDING_UPLOAD',
  video_url       TEXT,
  caption         TEXT,
  error_log       TEXT,
  attempts        INTEGER     NOT NULL DEFAULT 0,
  last_checked_at TIMESTAMPTZ,
  meta_post_id    VARCHAR(255),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes da publish_queue
CREATE INDEX IF NOT EXISTS idx_publish_queue_status      ON publish_queue (status);
CREATE INDEX IF NOT EXISTS idx_publish_queue_offer_id    ON publish_queue (offer_id);
CREATE INDEX IF NOT EXISTS idx_publish_queue_meta_post_id ON publish_queue (meta_post_id);


-- ─────────────────────────────────────────────
-- 4. Tabela wishlist
-- (fonte: 1712200000000-create-wishlist-table.sql)
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS wishlist (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_id   UUID NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, offer_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_user_id ON wishlist (user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_offer_id ON wishlist (offer_id);


-- ─────────────────────────────────────────────
-- 5. Tabela app_config
-- (fonte: 1711900000000-create-app-config-table.sql)
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS app_config (
  key   VARCHAR(100) PRIMARY KEY,
  value TEXT         NOT NULL
);
