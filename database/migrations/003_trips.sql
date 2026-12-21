-- =====================================================================
-- Migration 003: trips (the journal)
-- Run in pgAdmin Query Tool connected to "travel_tracker".
--
-- A country can have MANY trips (one row per visit), while
-- user_destinations keeps ONE status per country for the map.
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '003') THEN
    RAISE EXCEPTION 'Migration 003 has already been applied.';
  END IF;
END $$;

CREATE TABLE trips (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  country_code TEXT    NOT NULL REFERENCES countries (code) ON DELETE RESTRICT,
  title        TEXT    NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  start_date   DATE    NOT NULL,
  end_date     DATE,                      -- NULL = single day / not set
  rating       SMALLINT CHECK (rating BETWEEN 1 AND 5),
  notes        TEXT    CHECK (notes IS NULL OR char_length(notes) <= 5000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- A trip cannot end before it starts.
  CONSTRAINT trips_dates_check CHECK (end_date IS NULL OR end_date >= start_date)
);

-- "My trips, newest first" is the main query.
CREATE INDEX idx_trips_user_start ON trips (user_id, start_date DESC);
-- Foreign key column (PostgreSQL does not index these automatically).
CREATE INDEX idx_trips_country ON trips (country_code);

CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON trips
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO schema_migrations (version, description)
VALUES ('003', 'Trips (journal entries per country visit)');

COMMIT;