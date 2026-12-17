import { query } from "../config/database.js";

// Save the user's theme and map color.
// UPSERT: update the row if it exists, otherwise create it, so this also
// works for any account that somehow has no settings row yet.
export async function updateAppearance(userId, { theme, mapColor }) {
  const { rows } = await query(
    `INSERT INTO user_settings (user_id, theme, map_color)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id)
     DO UPDATE SET theme = EXCLUDED.theme, map_color = EXCLUDED.map_color
     RETURNING theme, map_color`,
    [userId, theme, mapColor]
  );
  return rows[0];
}
