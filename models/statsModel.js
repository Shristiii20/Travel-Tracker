import { query } from "../config/database.js";

/**
 * Headline numbers for the dashboard, computed in ONE query.
 * COUNT(*) FILTER (WHERE ...) counts only the rows matching a condition,
 * so we get every figure in a single pass instead of several queries.
 * ::int converts PostgreSQL's bigint (returned as a string by pg) to a number.
 */
export async function getSummary(userId) {
  const { rows } = await query(
    `SELECT
        COUNT(*) FILTER (WHERE d.status = 'visited')::int      AS visited,
        COUNT(*) FILTER (WHERE d.status = 'bucket_list')::int  AS bucket_list,
        COUNT(*) FILTER (WHERE d.status = 'planning')::int     AS planning,
        COUNT(DISTINCT c.continent) FILTER (WHERE d.status = 'visited')::int AS continents_visited,
        (SELECT COUNT(*)::int FROM countries)                  AS total_countries,
        (SELECT COUNT(DISTINCT continent)::int FROM countries) AS total_continents
       FROM user_destinations d
       JOIN countries c ON c.code = d.country_code
      WHERE d.user_id = $1`,
    [userId]
  );
  const s = rows[0];
  return {
    ...s,
    // One decimal place, e.g. 3 of 176 countries -> 1.7
    percent_of_world: Number(((s.visited / s.total_countries) * 100).toFixed(1)),
  };
}
