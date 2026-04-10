CREATE TABLE IF NOT EXISTS wishlist (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_id   UUID NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, offer_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_user_id ON wishlist (user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_offer_id ON wishlist (offer_id);
