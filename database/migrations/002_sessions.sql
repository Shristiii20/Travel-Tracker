-- =====================================================================
-- Migration 002: session storage for express-session (connect-pg-simple)
-- Run in pgAdmin Query Tool connected to "travel_tracker".
-- Sessions live in PostgreSQL so users stay logged in across server
-- restarts (the default in-memory store forgets everyone on restart).
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '002') THEN
    RAISE EXCEPTION 'Migration 002 has already been applied.';
  END IF;
END $$;

CREATE TABLE session (
  sid    VARCHAR      NOT NULL PRIMARY KEY,   -- random session id (the cookie value is signed)
  sess   JSON         NOT NULL,               -- session data, e.g. {"userId": 5, "cookie": {...}}
  expire TIMESTAMP(6) NOT NULL                -- when the session stops being valid
);

-- Lets the store quickly find and delete expired sessions.
CREATE INDEX idx_session_expire ON session (expire);

INSERT INTO schema_migrations (version, description)
VALUES ('002', 'Session store table for express-session');

COMMIT;