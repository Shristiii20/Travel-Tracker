// Decide whether the client wants JSON (API calls) or an HTML page (browser).
const wantsJson = (req) =>
  req.originalUrl.startsWith("/api") ||
  req.accepts(["html", "json"]) === "json";

/**
 * Runs when no route matched the request.
 */
export function notFound(req, res) {
  const message = `Route not found: ${req.method} ${req.originalUrl}`;

  if (wantsJson(req)) {
    return res.status(404).json({ success: false, error: { message } });
  }
  return res.status(404).render("errors/404");
}

/**
 * Central error handler. Express recognises error-handling middleware by its
 * FOUR parameters, so keep `next` even though it is rarely used.
 */
export function errorHandler(err, req, res, next) {
  // If the response has already started, we can't send a new one.
  if (res.headersSent) {
    return next(err);
  }

  const status = err.status || err.statusCode || 500;
  const isServerError = status >= 500;

  // Full details go to the server log only.
  console.error(
    `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${status}`
  );
  if (isServerError) {
    console.error(err);
  }

  // Never leak internals (SQL errors, file paths) to the user on 5xx errors.
  const message = isServerError
    ? "Something went wrong on our side. Please try again later."
    : err.message;

  if (wantsJson(req)) {
    return res.status(status).json({ success: false, error: { message } });
  }

  const view = status === 404 ? "errors/404" : "errors/500";
  return res.status(status).render(view, { message });
}