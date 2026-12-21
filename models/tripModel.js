import pool, { query } from "../config/database.js";

/**
 * Model layer for trips (journal entries).
 * Every query is scoped by user_id taken from the session, so a user can
 * never read or change another user's trips.
 *
 * DATE columns are returned as "YYYY-MM-DD" strings with to_char(): the pg
 * driver would otherwise turn them into JavaScript Dates in the server's time
 * zone, which can shift a calendar day by one.
 */

const BASE_COLUMNS = `t.id, t.title, t.country_code, c.name AS country_name, c.continent,
       to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
       to_char(t.end_date, 'YYYY-MM-DD')   AS end_date,
       t.rating, t.created_at, t.updated_at`;

// All of the user's trips, newest first. `notes` is cut short for the list.
export async function listByUser(userId) {
  const { rows } = await query(
    `SELECT ${BASE_COLUMNS}, LEFT(t.notes, 160) AS notes_preview
       FROM trips t
       JOIN countries c ON c.code = t.country_code
      WHERE t.user_id = $1
      ORDER BY t.start_date DESC, t.id DESC`,
    [userId]
  );
  return rows;
}

// One trip, only if it belongs to this user.
export async function findOwned(userId, id) {
  const { rows } = await query(
    `SELECT ${BASE_COLUMNS}, t.notes
       FROM trips t
       JOIN countries c ON c.code = t.country_code
      WHERE t.user_id = $1 AND t.id = $2`,
    [userId, id]
  );
  return rows[0] ?? null;
}

/**
 * Keep the map in sync with the journal. A trip means the country belongs on
 * the user's list:
 *   - trip already happened (end date, or start date, is today or earlier)
 *       -> the country becomes "visited"
 *   - trip is in the future
 *       -> new countries become "planning"; a "bucket_list" country is
 *          promoted to "planning"; "visited" and "planning" stay as they are
 * Runs inside the caller's transaction (`client`).
 */
async function syncDestination(client, userId, countryCode, startDate, endDate) {
  await client.query(
    `INSERT INTO user_destinations (user_id, country_code, status)
     VALUES ($1, $2,
             CASE WHEN COALESCE($4::date, $3::date) <= CURRENT_DATE
                  THEN 'visited' ELSE 'planning' END)
     ON CONFLICT (user_id, country_code)
     DO UPDATE SET status = CASE
         WHEN EXCLUDED.status = 'visited' THEN 'visited'
         WHEN user_destinations.status = 'bucket_list' THEN 'planning'
         ELSE user_destinations.status
       END`,
    [userId, countryCode, startDate, endDate || null]
  );
}

// Create a trip and sync the map in ONE transaction (both happen or neither).
export async function create(userId, v) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO trips (user_id, country_code, title, start_date, end_date, rating, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [userId, v.countryCode, v.title, v.startDate, v.endDate || null, v.rating || null, v.notes || null]
    );
    await syncDestination(client, userId, v.countryCode, v.startDate, v.endDate);
    await client.query("COMMIT");
    return rows[0].id;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Update a trip. Returns false if it does not exist (or is not the user's).
export async function update(userId, id, v) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query(
      `UPDATE trips
          SET country_code = $3, title = $4, start_date = $5, end_date = $6,
              rating = $7, notes = $8
        WHERE user_id = $1 AND id = $2`,
      [userId, id, v.countryCode, v.title, v.startDate, v.endDate || null, v.rating || null, v.notes || null]
    );
    if (rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    await syncDestination(client, userId, v.countryCode, v.startDate, v.endDate);
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Delete a trip. The country's map status is left alone on purpose.
export async function remove(userId, id) {
  const { rowCount } = await query(
    "DELETE FROM trips WHERE user_id = $1 AND id = $2",
    [userId, id]
  );
  return rowCount > 0;
}