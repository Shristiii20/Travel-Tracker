-- =====================================================================
-- Migration 001: core schema
-- Tables: countries, country_aliases, users, user_settings, user_destinations
-- Run in pgAdmin: Query Tool connected to the "travel_tracker" database.
-- Requires PostgreSQL 12 or newer.
-- =====================================================================

BEGIN;

-- 1. Migration bookkeeping ----------------------------------------------
-- Records which migrations have been applied, so we never run one twice.
CREATE TABLE IF NOT EXISTS schema_migrations (
  version     TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Stop immediately if this migration was already applied.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '001') THEN
    RAISE EXCEPTION 'Migration 001 has already been applied.';
  END IF;
END $$;

-- 2. Helper: keep updated_at current ---------------------------------------
-- A trigger function that stamps the row with the current time on every UPDATE.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. countries --------------------------------------------------------------
-- Reference data. The primary key is the same 2-letter code used as the
-- id of each <path> in the SVG map, so the map and database always agree.
-- (Kosovo uses "XK", a widely used code that is not official ISO.)
CREATE TABLE countries (
  code      TEXT PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
  name      TEXT NOT NULL UNIQUE,
  continent TEXT NOT NULL CHECK (continent IN (
    'Africa', 'Antarctica', 'Asia', 'Europe',
    'North America', 'Oceania', 'South America'
  ))
);

-- 4. country_aliases --------------------------------------------------------
-- One country can have many alternative names ("USA", "Ivory Coast", ...).
-- This is a one-to-many relationship, which is why aliases are not stored
-- as a comma-separated string inside countries.
CREATE TABLE country_aliases (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  country_code TEXT NOT NULL REFERENCES countries (code) ON DELETE CASCADE,
  alias        TEXT NOT NULL CHECK (char_length(alias) BETWEEN 1 AND 100)
);

-- Case-insensitive uniqueness: "usa" and "USA" cannot both exist.
CREATE UNIQUE INDEX country_aliases_alias_lower_key
  ON country_aliases (LOWER(alias));

-- PostgreSQL does NOT automatically index foreign key columns.
CREATE INDEX idx_country_aliases_country ON country_aliases (country_code);

-- 5. users ------------------------------------------------------------------
-- Account + profile data. Passwords are NEVER stored, only a bcrypt hash.
CREATE TABLE users (
  id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username          TEXT NOT NULL
                    CHECK (username ~ '^[A-Za-z0-9_]{3,30}$'),
  email             TEXT NOT NULL
                    CHECK (char_length(email) <= 254
                           AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  password_hash     TEXT NOT NULL,
  full_name         TEXT CHECK (full_name IS NULL OR char_length(full_name) BETWEEN 1 AND 100),
  home_country_code TEXT REFERENCES countries (code) ON DELETE SET NULL,
  bio               TEXT CHECK (bio IS NULL OR char_length(bio) <= 500),
  avatar_url        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Case-insensitive uniqueness for login identifiers.
CREATE UNIQUE INDEX users_username_lower_key ON users (LOWER(username));
CREATE UNIQUE INDEX users_email_lower_key    ON users (LOWER(email));
CREATE INDEX idx_users_home_country ON users (home_country_code);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. user_settings ----------------------------------------------------------
-- Exactly one row per user (the primary key IS the foreign key: 1-to-1).
-- map_color is always stored as a hex code, which fixes the old
-- "teal vs indigo" problem of mixing named colors and swatch colors.
CREATE TABLE user_settings (
  user_id           INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  theme             TEXT NOT NULL DEFAULT 'midnight'
                    CHECK (theme IN ('midnight', 'explorer', 'ocean', 'sakura', 'sunset', 'vintage')),
  map_color         TEXT NOT NULL DEFAULT '#51d6c2'
                    CHECK (map_color ~ '^#[0-9A-Fa-f]{6}$'),
  is_profile_public BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. user_destinations ------------------------------------------------------
-- The link between a user and a country (a many-to-many relationship that
-- also carries data: the status). A country has ONE status per user, so
-- moving "bucket_list" -> "visited" is an UPDATE, not a second row.
-- This is what gives one map entry per country, however many trips exist.
CREATE TABLE user_destinations (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  country_code TEXT NOT NULL REFERENCES countries (code) ON DELETE RESTRICT,
  status       TEXT NOT NULL CHECK (status IN ('visited', 'planning', 'bucket_list')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_destinations_user_country_key UNIQUE (user_id, country_code)
);

-- Fast "give me this user's visited countries".
CREATE INDEX idx_user_destinations_user_status ON user_destinations (user_id, status);
-- Foreign key column used in joins and in the RESTRICT check.
CREATE INDEX idx_user_destinations_country ON user_destinations (country_code);

CREATE TRIGGER trg_user_destinations_updated_at
  BEFORE UPDATE ON user_destinations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. Record the migration ---------------------------------------------------
INSERT INTO schema_migrations (version, description)
VALUES ('001', 'Core schema: countries, aliases, users, settings, destinations');

COMMIT;