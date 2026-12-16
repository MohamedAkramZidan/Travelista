-- 0002: Keycloak identity model and booking hardening.
--
-- Keycloak owns identity and passwords. The application keeps its own UUID and
-- stores the Keycloak subject as a unique external reference, so every existing
-- foreign key that points at users(id) stays valid.

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS keycloak_user_id UUID;
CREATE UNIQUE INDEX IF NOT EXISTS users_keycloak_user_id_uq
  ON users (keycloak_user_id) WHERE keycloak_user_id IS NOT NULL;

-- Passwords are never stored in the application database.
ALTER TABLE users DROP COLUMN IF EXISTS password_hash;

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone STRING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS nationality STRING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country_of_residence STRING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS city STRING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_name STRING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_phone STRING;

CREATE TABLE IF NOT EXISTS travel_documents (
  document_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type STRING NOT NULL,
  document_number STRING NOT NULL,
  issuing_country STRING NOT NULL,
  issue_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  is_primary BOOL NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT travel_documents_type_check
    CHECK (document_type IN ('Passport', 'National ID')),
  CONSTRAINT travel_documents_dates_check CHECK (expiry_date > issue_date)
);

CREATE INDEX IF NOT EXISTS travel_documents_user_id_idx
  ON travel_documents (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS travel_documents_one_primary_uq
  ON travel_documents (user_id) WHERE is_primary;

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'USD';

-- ---------------------------------------------------------------------------
-- idempotency
-- ---------------------------------------------------------------------------
ALTER TABLE idempotency_keys
  ADD COLUMN IF NOT EXISTS operation STRING NOT NULL DEFAULT 'unknown';

-- ---------------------------------------------------------------------------
-- flight catalogue metadata used by the frontend cards
-- ---------------------------------------------------------------------------
ALTER TABLE flights ADD COLUMN IF NOT EXISTS aircraft STRING;
ALTER TABLE flights ADD COLUMN IF NOT EXISTS stops INT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- hotel catalogue metadata used by the frontend cards
-- ---------------------------------------------------------------------------
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS star_rating INT;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS neighbourhood STRING;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS property_type STRING;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS review_score DECIMAL(3,1);
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS review_count INT;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS image_src STRING;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS image_alt STRING;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS facilities JSONB;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS free_cancellation BOOL NOT NULL DEFAULT true;

-- ---------------------------------------------------------------------------
-- room bookings: how many rooms of the same type a booking holds
-- ---------------------------------------------------------------------------
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS rooms INT NOT NULL DEFAULT 1;
ALTER TABLE room_bookings ADD CONSTRAINT IF NOT EXISTS room_bookings_rooms_check
  CHECK (rooms > 0);

CREATE INDEX IF NOT EXISTS room_bookings_room_dates_idx
  ON room_bookings (room_id, start_date, end_date);
