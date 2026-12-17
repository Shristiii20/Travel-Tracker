import { query } from "../config/database.js";

/**
 * Model layer: the ONLY place that contains SQL for countries.
 * Every query is parameterized ($1, $2...) so user input can never
 * be executed as SQL (prevents SQL injection).
 */

// All countries, optionally filtered by continent, sorted A-Z.
export async function findAll(continent = null) {
  const { rows } = await query(
    `SELECT code, name, continent
       FROM countries
      WHERE ($1::text IS NULL OR continent = $1)
      ORDER BY name`,
    [continent]
  );
  return rows;
}

// One country by its 2-letter code, plus its aliases as an array.
export async function findByCode(code) {
  const { rows } = await query(
    `SELECT c.code, c.name, c.continent,
            COALESCE(
              ARRAY_AGG(a.alias ORDER BY a.alias) FILTER (WHERE a.alias IS NOT NULL),
              '{}'
            ) AS aliases
       FROM countries c
       LEFT JOIN country_aliases a ON a.country_code = c.code
      WHERE c.code = $1
      GROUP BY c.code`,
    [code]
  );
  return rows[0] ?? null;
}