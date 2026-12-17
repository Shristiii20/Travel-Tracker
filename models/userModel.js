import pool, { query } from "../config/database.js";

/**
 * Model layer for users. All SQL is parameterized.
 * Rows returned to the app NEVER include password_hash except from
 * findForLogin, which exists only for verifying a password.
 */

// Public-safe columns (no password_hash).
const SAFE_COLUMNS = `id, username, email, full_name, home_country_code,
                      bio, avatar_url, created_at`;

/**
 * Create a user AND their default settings row in ONE transaction:
 * either both rows exist or neither does.
 * Throws the raw pg error on duplicates (code 23505); the controller
 * decides how to turn that into a friendly message.
 */
export async function createUser({ username, email, passwordHash, fullName }) {
  const client = await pool.connect(); // a transaction needs ONE dedicated connection
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO users (username, email, password_hash, full_name)
       VALUES ($1, $2, $3, $4)
       RETURNING ${SAFE_COLUMNS}`,
      [username, email, passwordHash, fullName || null]
    );
    await client.query("INSERT INTO user_settings (user_id) VALUES ($1)", [rows[0].id]);
    await client.query("COMMIT");
    return rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release(); // ALWAYS give the connection back to the pool
  }
}

// Used at login: look up by username OR email (case-insensitive), with hash.
export async function findForLogin(identifier) {
  const { rows } = await query(
    `SELECT id, username, password_hash
       FROM users
      WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
      LIMIT 1`,
    [identifier]
  );
  return rows[0] ?? null;
}

// Used on every request to load the logged-in user from the session's id.
// Joins user_settings so the theme and map color come back in the same query.
export async function findById(id) {
  const { rows } = await query(
    `SELECT u.id, u.username, u.email, u.full_name, u.home_country_code,
            u.bio, u.avatar_url, u.created_at,
            COALESCE(s.theme, 'midnight')      AS theme,
            COALESCE(s.map_color, '#51d6c2')   AS map_color
       FROM users u
       LEFT JOIN user_settings s ON s.user_id = u.id
      WHERE u.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}
