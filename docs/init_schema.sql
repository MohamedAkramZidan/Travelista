CREATE DATABASE travel_booking;

-- Connect to travel_booking before running the remaining statements.

-- Enums
CREATE TYPE order_status AS ENUM (
  'pending', 'confirmed', 'cancelled', 'expired'
);

CREATE TYPE payment_status AS ENUM (
  'pending', 'requires_action', 'paid', 'failed', 'refunded'
);

CREATE TYPE booking_status AS ENUM (
  'held', 'confirmed', 'cancelled', 'expired'
);

CREATE TYPE idempotency_status AS ENUM (
  'processing', 'completed', 'failed'
);

-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY,
  keycloak_user_id UUID NOT NULL UNIQUE,
  full_name STRING NOT NULL,
  email STRING NOT NULL,
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX users_email_lower_uq
  ON users (lower(email));

-- Orders
CREATE TABLE orders (
  order_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status order_status NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(12,2) NOT NULL CHECK (total_amount >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (order_id, user_id)
);

CREATE INDEX orders_user_id_idx ON orders (user_id);
CREATE INDEX orders_status_expires_at_idx ON orders (status, expires_at);

-- Payments
CREATE TABLE payments (
  payment_id UUID PRIMARY KEY,
  order_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  provider STRING NOT NULL,
  provider_payment_id STRING,
  amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (order_id, user_id)
    REFERENCES orders (order_id, user_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX payments_provider_payment_uq
  ON payments (provider, provider_payment_id);

CREATE INDEX payments_order_id_idx ON payments (order_id);
CREATE INDEX payments_user_id_idx ON payments (user_id);
CREATE INDEX payments_status_created_at_idx ON payments (status, created_at);

CREATE UNIQUE INDEX payments_one_paid_per_order_uq
  ON payments (order_id) WHERE status = 'paid';

-- Payment audit events
CREATE TABLE payment_events (
  payment_event_id UUID PRIMARY KEY,
  payment_id UUID NOT NULL REFERENCES payments(payment_id) ON DELETE RESTRICT,
  old_status payment_status,
  new_status payment_status NOT NULL,
  source STRING NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX payment_events_payment_created_at_idx
  ON payment_events (payment_id, created_at);

-- Idempotency
CREATE TABLE idempotency_keys (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  idempotency_key STRING NOT NULL,
  request_hash STRING NOT NULL,
  status idempotency_status NOT NULL DEFAULT 'processing',
  order_id UUID REFERENCES orders(order_id) ON DELETE RESTRICT,
  payment_id UUID REFERENCES payments(payment_id) ON DELETE RESTRICT,
  response_status INT,
  response_body JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, idempotency_key)
);

CREATE INDEX idempotency_keys_order_id_idx ON idempotency_keys (order_id);
CREATE INDEX idempotency_keys_payment_id_idx ON idempotency_keys (payment_id);
CREATE INDEX idempotency_keys_expires_at_idx ON idempotency_keys (expires_at);

-- Airports and flights
CREATE TABLE airports (
  iata_code CHAR(3) PRIMARY KEY,
  name STRING NOT NULL,
  city STRING NOT NULL,
  country STRING NOT NULL,
  timezone STRING NOT NULL
);

CREATE TABLE flights (
  flight_id UUID PRIMARY KEY,
  airline STRING NOT NULL,
  flight_number STRING NOT NULL,
  total_seats INT NOT NULL,
  origin CHAR(3) NOT NULL REFERENCES airports(iata_code) ON DELETE RESTRICT,
  destination CHAR(3) NOT NULL REFERENCES airports(iata_code) ON DELETE RESTRICT,
  departure_time TIMESTAMPTZ NOT NULL,
  arrival_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (arrival_time > departure_time),
  CHECK (origin <> destination),
  UNIQUE (airline, flight_number, departure_time)
);

CREATE INDEX flights_route_departure_idx
  ON flights (origin, destination, departure_time);

CREATE INDEX flights_origin_idx ON flights (origin);
CREATE INDEX flights_destination_idx ON flights (destination);

CREATE TABLE flight_seats (
  flight_seat_id UUID PRIMARY KEY,
  flight_id UUID NOT NULL REFERENCES flights(flight_id) ON DELETE RESTRICT,
  seat_number STRING NOT NULL,
  cabin_class STRING NOT NULL,
  price DECIMAL(12,2) NOT NULL CHECK (price >= 0),
  currency CHAR(3) NOT NULL,
  UNIQUE (flight_id, seat_number)
);

-- Passengers
CREATE TABLE passengers (
  passenger_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  full_name STRING NOT NULL,
  date_of_birth DATE NOT NULL,
  nationality CHAR(2),
  document_type STRING,
  document_number STRING,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX passengers_user_id_idx ON passengers (user_id);

-- Flight bookings
CREATE TABLE flight_bookings (
  flight_booking_id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(order_id) ON DELETE RESTRICT,
  flight_seat_id UUID NOT NULL REFERENCES flight_seats(flight_seat_id) ON DELETE RESTRICT,
  passenger_id UUID NOT NULL REFERENCES passengers(passenger_id) ON DELETE RESTRICT,
  status booking_status NOT NULL DEFAULT 'held',
  price_paid DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL,
  expires_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX flight_bookings_order_id_idx ON flight_bookings (order_id);
CREATE INDEX flight_bookings_passenger_id_idx ON flight_bookings (passenger_id);

CREATE UNIQUE INDEX flight_bookings_active_seat_uq
  ON flight_bookings (flight_seat_id)
  WHERE status IN ('held', 'confirmed');

-- Hotels and rooms
CREATE TABLE hotels (
  hotel_id UUID PRIMARY KEY,
  name STRING NOT NULL,
  street STRING NOT NULL,
  city STRING NOT NULL,
  country STRING NOT NULL,
  UNIQUE (name, city, street)
);

CREATE INDEX hotels_country_city_idx ON hotels (country, city);

CREATE TABLE rooms (
  room_id UUID PRIMARY KEY,
  hotel_id UUID NOT NULL REFERENCES hotels(hotel_id) ON DELETE RESTRICT,
  name STRING NOT NULL,
  room_type STRING,
  capacity INT NOT NULL CHECK (capacity > 0),
  price_per_night DECIMAL(12,2) NOT NULL CHECK (price_per_night >= 0),
  total_rooms INT NOT NULL CHECK (total_rooms >= 0),
  currency CHAR(3) NOT NULL,
  UNIQUE (hotel_id, name)
);

-- Room bookings
CREATE TABLE room_bookings (
  room_booking_id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(order_id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(room_id) ON DELETE RESTRICT,
  status booking_status NOT NULL DEFAULT 'held',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  guests INT NOT NULL CHECK (guests > 0),
  total_price DECIMAL(12,2) NOT NULL CHECK (total_price >= 0),
  currency CHAR(3) NOT NULL,
  expires_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date > start_date)
);

CREATE INDEX room_bookings_order_id_idx ON room_bookings (order_id);
CREATE INDEX room_bookings_room_id_idx ON room_bookings (room_id);
