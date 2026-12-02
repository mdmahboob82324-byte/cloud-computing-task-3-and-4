CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'conductor', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bus_routes (
  id          SERIAL PRIMARY KEY,
  origin      TEXT NOT NULL,
  destination TEXT NOT NULL,
  UNIQUE (origin, destination)
);

-- Single source of truth for pricing (amounts in minor units, e.g. paise)
CREATE TABLE IF NOT EXISTS pass_prices (
  route_id    INT  NOT NULL REFERENCES bus_routes(id),
  pass_type   TEXT NOT NULL CHECK (pass_type IN ('DAILY', 'WEEKLY', 'MONTHLY')),
  price_minor INT  NOT NULL CHECK (price_minor > 0),
  active      BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (route_id, pass_type)
);

CREATE TABLE IF NOT EXISTS passes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  route_id        INT  NOT NULL REFERENCES bus_routes(id),
  pass_type       TEXT NOT NULL CHECK (pass_type IN ('DAILY', 'WEEKLY', 'MONTHLY')),
  price_minor     INT  NOT NULL CHECK (price_minor > 0),
  status          TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'CANCELLED')),
  idempotency_key TEXT NOT NULL,
  payment_ref     TEXT,
  valid_from      TIMESTAMPTZ,
  valid_to        TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)          -- retry/double-click never creates 2 passes
);
CREATE INDEX IF NOT EXISTS idx_passes_user ON passes (user_id, created_at DESC);

-- Price paid can never be changed after the pass is created
CREATE OR REPLACE FUNCTION prevent_price_change() RETURNS trigger AS $$
BEGIN
  IF NEW.price_minor <> OLD.price_minor THEN
    RAISE EXCEPTION 'price_minor is immutable';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS passes_price_immutable ON passes;
CREATE TRIGGER passes_price_immutable BEFORE UPDATE ON passes
  FOR EACH ROW EXECUTE FUNCTION prevent_price_change();

-- Every scan is recorded; UNIQUE nonce blocks QR replay
CREATE TABLE IF NOT EXISTS pass_scans (
  id         BIGSERIAL PRIMARY KEY,
  pass_id    UUID NOT NULL REFERENCES passes(id),
  nonce      TEXT NOT NULL UNIQUE,
  scanned_by UUID NOT NULL REFERENCES users(id),
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID,
  pass_id    UUID,
  action     TEXT NOT NULL,
  details    JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Sample data
INSERT INTO bus_routes (origin, destination) VALUES
  ('Central Station', 'Airport'),
  ('City Centre', 'University'),
  ('Old Town', 'Tech Park')
ON CONFLICT DO NOTHING;

INSERT INTO pass_prices (route_id, pass_type, price_minor)
SELECT r.id, t.pass_type, t.price
FROM bus_routes r
CROSS JOIN (VALUES ('DAILY', 5000), ('WEEKLY', 25000), ('MONTHLY', 80000)) AS t(pass_type, price)
ON CONFLICT DO NOTHING;
