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

/**
 * Escape the characters that have a special meaning inside LIKE / ILIKE
 * patterns (% _ and the escape character \). Without this, a user typing
 * "%" would match every country.
 */
export const escapeLike = (text) => text.replace(/[\\%_]/g, "\\$&");

/**
 * Autocomplete search over country names AND aliases (e.g. "uk" finds
 * United Kingdom). Best matches come first:
 *   0 exact match   1 starts with the text   2 a word starts with the text
 *   3 contains the text
 * A country matched by both its name and an alias appears once, with its
 * best rank. `matched_alias` is set when the hit came from an alias.
 */
export async function search(text, limit = 8) {
  const safe = escapeLike(text);
  const prefix = `${safe}%`;
  const wordStart = `% ${safe}%`;
  const contains = `%${safe}%`;

  const { rows } = await query(
    `SELECT code, name, continent, matched_alias
       FROM (
         SELECT DISTINCT ON (code) code, name, continent, matched_alias, rank
           FROM (
             -- 1) hits on the country name
             SELECT c.code, c.name, c.continent, NULL::text AS matched_alias,
                    CASE WHEN LOWER(c.name) = LOWER($1) THEN 0
                         WHEN c.name ILIKE $2 THEN 1
                         WHEN c.name ILIKE $3 THEN 2
                         ELSE 3 END AS rank
               FROM countries c
              WHERE c.name ILIKE $4

             UNION ALL

             -- 2) hits on an alias (ranked slightly worse than the same
             --    quality name hit, so real names win ties)
             SELECT c.code, c.name, c.continent, a.alias AS matched_alias,
                    CASE WHEN LOWER(a.alias) = LOWER($1) THEN 0
                         WHEN a.alias ILIKE $2 THEN 1
                         WHEN a.alias ILIKE $3 THEN 2
                         ELSE 3 END AS rank
               FROM country_aliases a
               JOIN countries c ON c.code = a.country_code
              WHERE a.alias ILIKE $4
           ) hits
          ORDER BY code, rank, matched_alias NULLS FIRST
       ) best
      ORDER BY rank, name
      LIMIT $5`,
    [text, prefix, wordStart, contains, limit]
  );
  return rows;
}