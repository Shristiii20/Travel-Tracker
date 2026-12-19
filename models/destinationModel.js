import { query } from "../config/database.js";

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