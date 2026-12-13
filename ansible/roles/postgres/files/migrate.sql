-- Schema used by the Auth Service (Backend/Auth-Service).
-- The service also runs GORM AutoMigrate on startup; this file keeps the
-- Ansible provisioning in sync with the Go model.

CREATE TABLE IF NOT EXISTS users (
    id           UUID PRIMARY KEY,
    keycloak_id  TEXT NOT NULL,
    username     TEXT NOT NULL,
    email        TEXT NOT NULL,
    first_name   TEXT NOT NULL,
    last_name    TEXT NOT NULL,
    phone_number TEXT,
    status       TEXT NOT NULL DEFAULT 'active',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_keycloak_id ON users (keycloak_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email);
