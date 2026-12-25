import { query } from "../config/database.js";

/**
 * What THIS user has with ONE country: their list status and their trips.
 * Both queries are scoped by user_id, so nobody sees another user's data.
 */
export async function getUserContext(userId, code) {
  const [dest, trips] = await Promise.all([
    query(
      `SELECT status FROM user_destinations WHERE user_id = $1 AND country_code = $2`,
      [userId, code]
    ),
    query(
      `SELECT id, title,
              to_char(start_date, 'YYYY-MM-DD') AS start_date,
              to_char(end_date, 'YYYY-MM-DD')   AS end_date,
              rating
         FROM trips
        WHERE user_id = $1 AND country_code = $2
        ORDER BY start_date DESC, id DESC`,
      [userId, code]
    ),
  ]);
  return { status: dest.rows[0]?.status ?? null, trips: trips.rows };
}