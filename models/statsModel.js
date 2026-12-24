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

/**
 * Countries per continent, split by status, for the stacked bar chart.
 * LEFT JOIN keeps continents where the user has nothing yet (they show as 0).
 */
export async function byContinent(userId) {
  const { rows } = await query(
    `SELECT c.continent,
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE d.status = 'visited')::int     AS visited,
            COUNT(*) FILTER (WHERE d.status = 'planning')::int    AS planning,
            COUNT(*) FILTER (WHERE d.status = 'bucket_list')::int AS bucket_list
       FROM countries c
       LEFT JOIN user_destinations d
              ON d.country_code = c.code AND d.user_id = $1
      GROUP BY c.continent
      ORDER BY c.continent`,
    [userId]
  );
  return rows;
}

// Number of trips that start in each calendar year.
export async function tripsPerYear(userId) {
  const { rows } = await query(
    `SELECT EXTRACT(YEAR FROM start_date)::int AS year, COUNT(*)::int AS trips
       FROM trips
      WHERE user_id = $1
      GROUP BY 1
      ORDER BY 1`,
    [userId]
  );
  return rows;
}

// How many trips got each star rating (only rated trips).
export async function ratingDistribution(userId) {
  const { rows } = await query(
    `SELECT rating, COUNT(*)::int AS trips
       FROM trips
      WHERE user_id = $1
        AND rating IS NOT NULL
        AND COALESCE(end_date, start_date) <= CURRENT_DATE
      GROUP BY rating
      ORDER BY rating`,
    [userId]
  );

  return rows;
}

/**
 * Headline trip numbers. "days travelled" only counts trips that have
 * already started, and a trip without an end date counts as one day.
 * date - date gives a whole number of days in PostgreSQL.
 */
export async function tripSummary(userId) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS trips,
            COUNT(DISTINCT country_code)::int AS countries,
            COALESCE(SUM(LEAST(COALESCE(end_date, start_date), CURRENT_DATE) - start_date + 1)
                     FILTER (WHERE start_date <= CURRENT_DATE), 0)::int AS days,
            ROUND(AVG(rating) FILTER(WHERE COALESCE(end_date, start_date) <= CURRENT_DATE), 1)::float AS avg_rating
       FROM trips
      WHERE user_id = $1`,
    [userId]
  );
  return rows[0];
}

// The countries visited most often (by number of trips).
export async function topCountries(userId, limit = 5) {
  const { rows } = await query(
    `SELECT c.name, COUNT(*)::int AS trips
       FROM trips t
       JOIN countries c ON c.code = t.country_code
      WHERE t.user_id = $1
        AND t.start_date <= CURRENT_DATE
      GROUP BY c.name
      ORDER BY trips DESC, c.name
      LIMIT $2`,
    [userId, limit]
  );

  return rows;
}