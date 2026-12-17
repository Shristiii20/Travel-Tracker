import * as Settings from "../models/settingsModel.js";
import { validateAppearance } from "../utils/validators.js";
import { THEMES, MAP_COLOR_PRESETS } from "../utils/themes.js";

const render = (res, status, extra = {}) =>
  res.status(status).render("settings", {
    title: "Settings",
    active: "settings",
    themes: THEMES,
    presets: MAP_COLOR_PRESETS,
    errors: {},
    saved: false,
    ...extra,
  });

// GET /settings
export function showSettings(req, res) {
  render(res, 200, { saved: req.query.saved === "1" });
}

// POST /settings/appearance
export async function updateAppearance(req, res) {
  const { errors, values } = validateAppearance(req.body);

  if (Object.keys(errors).length > 0) {
    return render(res, 400, { errors });
  }

  await Settings.updateAppearance(req.user.id, values);
  // Post/Redirect/Get: refreshing the page won't re-submit the form.
  res.redirect("/settings?saved=1");
}
