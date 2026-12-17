import bcrypt from "bcrypt";
import * as User from "../models/userModel.js";
import { validateRegistration, validateLogin } from "../utils/validators.js";

// bcrypt cost factor: each +1 doubles the work. 12 is a common 2020s default.
const BCRYPT_ROUNDS = 12;

// A real-looking hash used when the user does not exist, so a login for an
// unknown account takes about as long as one for a real account. This blocks
// "timing attacks" that reveal which usernames exist.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS);

// express-session uses callbacks; these wrappers let us use async/await.
const regenerateSession = (req) =>
  new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
const saveSession = (req) =>
  new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
const destroySession = (req) =>
  new Promise((resolve, reject) => req.session.destroy((e) => (e ? reject(e) : resolve())));

/**
 * Start a logged-in session. regenerate() issues a NEW session id first,
 * which prevents "session fixation" (an attacker planting a known id).
 */
async function logIn(req, userId) {
  await regenerateSession(req);
  req.session.userId = userId;
  await saveSession(req); // make sure it is stored BEFORE we redirect
}

// ---------- Register ----------
export function showRegister(req, res) {
  res.render("auth/register", { title: "Create account", errors: {}, values: {} });
}

export async function register(req, res) {
  const { errors, values } = validateRegistration(req.body);

  const rerender = (status, errs) => {
    // Never send the password back to the browser.
    const { password, confirmPassword, ...safeValues } = values;
    return res.status(status).render("auth/register", {
      title: "Create account",
      errors: errs,
      values: safeValues,
    });
  };

  if (Object.keys(errors).length > 0) return rerender(400, errors);

  const passwordHash = await bcrypt.hash(values.password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await User.createUser({
      username: values.username,
      email: values.email,
      passwordHash,
      fullName: values.fullName,
    });
  } catch (err) {
    // 23505 = unique_violation. Catching it (instead of checking first) is
    // race-safe: two simultaneous sign-ups cannot both pass.
    if (err.code === "23505") {
      const field = err.constraint?.includes("email") ? "email" : "username";
      return rerender(409, {
        [field]: `That ${field} is already taken.`,
      });
    }
    throw err; // anything else -> central error handler (500)
  }

  await logIn(req, user.id);
  res.redirect("/dashboard");
}

// ---------- Login ----------
export function showLogin(req, res) {
  res.render("auth/login", { title: "Log in", errors: {}, values: {} });
}

export async function login(req, res) {
  const { errors, values } = validateLogin(req.body);

  const rerender = (status, errs) =>
    res.status(status).render("auth/login", {
      title: "Log in",
      errors: errs,
      values: { identifier: values.identifier }, // never echo the password
    });

  if (Object.keys(errors).length > 0) return rerender(400, errors);

  const user = await User.findForLogin(values.identifier);

  // Always run bcrypt.compare (even for unknown users) and use ONE generic
  // message so attackers cannot tell whether the username or password was wrong.
  const hashToCheck = user ? user.password_hash : DUMMY_HASH;
  const passwordMatches = await bcrypt.compare(values.password, hashToCheck);

  if (!user || !passwordMatches) {
    return rerender(401, { form: "Invalid username/email or password." });
  }

  await logIn(req, user.id);
  res.redirect("/dashboard");
}

// ---------- Logout ----------
export async function logout(req, res) {
  await destroySession(req); // delete the row from the session table
  res.clearCookie("tt.sid");
  res.redirect("/");
}
