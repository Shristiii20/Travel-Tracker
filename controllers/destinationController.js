import * as Destination from "../models/destinationModel.js";
import * as Country from "../models/countryModel.js";
import { HttpError } from "../utils/httpError.js";
import { DESTINATION_STATUSES } from "../utils/statuses.js";

// Read and validate the :code URL parameter (2 capital letters).
function readCode(req) {
  const code = String(req.params.code).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new HttpError(400, "Country code must be exactly 2 letters, e.g. IN");
  }
  return code;
}

// GET /api/destinations
export async function listDestinations(req, res) {
  const rows = await Destination.findByUser(req.user.id);
  res.json({ success: true, data: { count: rows.length, destinations: rows } });
}

// PUT /api/destinations/:code   body: { "status": "visited" }
// PUT means "make the resource look like this": it adds the country if it is
// new, or changes the status if it is already on the list. Repeating the same
// request gives the same result (idempotent).
export async function setDestination(req, res) {
  const code = readCode(req);
  const status = req.body?.status;

  if (!DESTINATION_STATUSES.includes(status)) {
    throw new HttpError(400, `status must be one of: ${DESTINATION_STATUSES.join(", ")}`);
  }

  // Check the country exists so we can answer 404 instead of a database error.
  const country = await Country.findByCode(code);
  if (!country) throw new HttpError(404, `No country with code ${code}`);

  const destination = await Destination.upsert(req.user.id, code, status);
  res.json({
    success: true,
    data: { code: destination.country_code, name: country.name, status: destination.status },
  });
}

// DELETE /api/destinations/:code
export async function removeDestination(req, res) {
  const code = readCode(req);
  const removed = await Destination.remove(req.user.id, code);
  if (!removed) throw new HttpError(404, `${code} is not on your list`);
  res.json({ success: true, data: { code, status: null } });
}