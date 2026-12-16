import pg from "pg";
import { env } from "./environment.js";

const { Pool } = pg;

// A Pool keeps several connections open and reuses them across requests.
// Opening a new connection per request is slow; a single shared connection
// would make requests wait for each other.
const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  max: 10, // maximum simultaneous connections
  idleTimeoutMillis: 30000, // close connections idle for 30 seconds
  connectionTimeoutMillis: 5000, // give up if no connection within 5 seconds
  // SSL will be added in the deployment module (hosted databases require it).
});

// Without this listener, an error on an idle connection (e.g. the database
// restarts) would crash the whole Node process.
pool.on("error", (err) => {
  console.error("Unexpected error on an idle database connection:", err.message);
});

/**
 * Run a parameterized query. Always pass user input through `params`
 * ($1, $2, ...) and never concatenate it into the SQL string; that is
 * what prevents SQL injection.
 */
export const query = (text, params) => pool.query(text, params);

/**
 * Cheap round-trip to confirm the database is reachable.
 * Used at startup and by the /health endpoint.
 */
export async function testConnection() {
  const { rows } = await pool.query(
    "SELECT current_database() AS db, NOW() AS server_time"
  );
  return rows[0];
}

export default pool;