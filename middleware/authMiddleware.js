import * as User from "../models/userModel.js";

/**
 * Runs on every request. If the session holds a userId, load that user and
 * expose it to the routes (req.user) and to every EJS view (currentUser).
 */
export async function loadCurrentUser(req, res, next) {
  req.user = null;
  res.locals.currentUser = null;

  if (req.session?.userId) {
    const user = await User.findById(req.session.userId);
    if (user) {
      req.user = user;
      res.locals.currentUser = user;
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

// Guard for login/register pages: logged-in users don't need them.
export function redirectIfAuthenticated(req, res, next) {
  if (req.user) return res.redirect("/dashboard");
  next();
}
