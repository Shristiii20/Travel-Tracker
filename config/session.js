import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pool from "./database.js";
import { env } from "./environment.js";

const PgStore = connectPgSimple(session);

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Session middleware. Only the user's id is stored in the session;
// the browser only receives a signed, random session id in a cookie.
export const sessionMiddleware = session({
  store: new PgStore({
    pool, // reuse our existing connection pool
    tableName: "session", // created by migration 002
    createTableIfMissing: false,
  }),
  name: "tt.sid", // custom cookie name (the default "connect.sid" reveals the stack)
  secret: env.sessionSecret,
  resave: false, // don't re-save sessions that did not change
  saveUninitialized: false, // don't create sessions for visitors who never log in
  cookie: {
    httpOnly: true, // JavaScript in the page cannot read the cookie (limits XSS damage)
    sameSite: "lax", // not sent on cross-site POSTs (basic CSRF protection)
    secure: env.isProduction, // HTTPS only in production
    maxAge: SEVEN_DAYS_MS,
  },
});
