/**
 * An Error that carries an HTTP status code.
 * The central errorHandler reads `err.status`, so throwing
 * `new HttpError(404, "...")` anywhere produces a clean 404 response.
 */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}