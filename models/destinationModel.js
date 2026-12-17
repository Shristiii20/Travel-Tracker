import { query } from "../config/database.js";

/**
 * Model layer for a user's country list (visited / planning / bucket_list).
 * More functions (add, update status, remove) arrive in the click-to-add module.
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