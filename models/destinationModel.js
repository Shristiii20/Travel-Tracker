import { query } from "../config/database.js";
import { escapeLike } from "./countryModel.js";

/**
 * Model layer for a user's country list (visited / planning / bucket_list).
 * Every query is scoped by user_id, which always comes from the logged-in
 * session (never from the request body), so users can only touch their own rows.
 */

// Every destination this user has, as lightweight rows for the map.
export async function findByUser(userId) {
  const { rows } = await query(
    `SELECT country_code, status
       FROM user_destinations
      WHERE user_id = $1
      ORDER BY country_code`,
    [userId]
  );
  return rows;
}

/**
 * Add a country to the user's list, or change its status if it is already there.
 * This is an "upsert": INSERT ... ON CONFLICT ... DO UPDATE. The UNIQUE
 * (user_id, country_code) constraint decides what counts as a conflict, so
 * a country can never appear twice for one user, even with simultaneous requests.
 */
export async function upsert(userId, countryCode, status) {
  const { rows } = await query(
    `INSERT INTO user_destinations (user_id, country_code, status)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, country_code)
     DO UPDATE SET status = EXCLUDED.status
     RETURNING country_code, status`,
    [userId, countryCode, status]
  );
  return rows[0];
}

// Remove a country from the user's list. Returns true if a row was deleted.
export async function remove(userId, countryCode) {
  const { rowCount } = await query(
    `DELETE FROM user_destinations
      WHERE user_id = $1 AND country_code = $2`,
    [userId, countryCode]
  );
  return rowCount > 0;
}

// ORDER BY clauses the "My Countries" page may use. User input only chooses a
// KEY of this object; it is never pasted into the SQL, so there is no injection risk.
const SORTS = {
  name: "c.name ASC",
  recent: "d.updated_at DESC, c.name ASC",
  continent: "c.continent ASC, c.name ASC",
  status: "d.status ASC, c.name ASC",
};
export const SORT_KEYS = Object.keys(SORTS);

/**
 * The user's list with full details, optionally filtered.
 * Each filter is optional: `$2::text IS NULL OR ...` means "ignore this
 * filter when it is null", so one query covers every combination.
 */
export async function findDetailed(userId, { status = null, continent = null, q = null, sort = "name" } = {}) {
  const orderBy = SORTS[sort] ?? SORTS.name;
  const namePattern = q ? `%${escapeLike(q)}%` : null;

  const { rows } = await query(
    `SELECT c.code, c.name, c.continent, d.status, d.created_at, d.updated_at
       FROM user_destinations d
       JOIN countries c ON c.code = d.country_code
      WHERE d.user_id = $1
        AND ($2::text IS NULL OR d.status = $2)
        AND ($3::text IS NULL OR c.continent = $3)
        AND ($4::text IS NULL OR c.name ILIKE $4)
      ORDER BY ${orderBy}`,
    [userId, status, continent, namePattern]
  );
  return rows;
}