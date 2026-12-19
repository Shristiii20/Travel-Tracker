import * as User from "../models/userModel.js";
import { DEFAULT_THEME, DEFAULT_MAP_COLOR } from "../utils/themes.js";

/**
 * Runs on every request. If the session holds a userId, load that user and
 * expose it to the routes (req.user) and to every EJS view (currentUser).
 * It also exposes the user's theme and map color to every view, so pages
 * render in the right theme from the very first byte (no flash of the wrong
 * colors). Visitors who are not logged in get the defaults.
 */
export async function loadCurrentUser(req, res, next) {
  req.user = null;
  res.locals.currentUser = null;
  res.locals.theme = DEFAULT_THEME;
  res.locals.mapColor = DEFAULT_MAP_COLOR;

  if (req.session?.userId) {
    const user = await User.findById(req.session.userId);
    if (user) {
      req.user = user;
      res.locals.currentUser = user;
      res.locals.theme = user.theme;
      res.locals.mapColor = user.map_color;
    } else {
      // The account was deleted while the session still existed.
      delete req.session.userId;
    }
  }
  next();
}

// Guard for pages that need a logged-in user.
export function requireAuth(req, res, next) {
  if (!req.user) return res.redirect("/login");
  next();
}

// Guard for JSON API routes: answer 401 instead of redirecting to a login page.
export function requireAuthApi(req, res, next) {
  if (!req.user) {
    return res
      .status(401)
      .json({ success: false, error: { message: "Please log in to continue." } });
  }
  next();
}

// Guard for login/register pages: logged-in users don't need them.
export function redirectIfAuthenticated(req, res, next) {
  if (req.user) return res.redirect("/dashboard");
  next();
}