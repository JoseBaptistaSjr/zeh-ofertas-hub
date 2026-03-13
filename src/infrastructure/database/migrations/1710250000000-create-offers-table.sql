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
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
