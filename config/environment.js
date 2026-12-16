import dotenv from "dotenv";

// Load variables from .env into process.env.
// If .env is missing (e.g. on a hosting platform that injects variables itself),
// this silently does nothing.
dotenv.config({ quiet: true });

// Variables the app cannot run without. We "fail fast" at startup instead of
// crashing later with a confusing database error.
const REQUIRED = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"];
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(", ")}. ` +
      "Copy .env.example to .env and fill in the values."
  );
}

const nodeEnv = process.env.NODE_ENV || "development";

// One validated, read-only configuration object used by the whole app.
export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT) || 3000,
  db: Object.freeze({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  }),
});