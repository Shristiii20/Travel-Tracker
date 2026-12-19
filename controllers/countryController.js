import * as Country from "../models/countryModel.js";
import { HttpError } from "../utils/httpError.js";

const CONTINENTS = [
  "Africa", "Antarctica", "Asia", "Europe",
  "North America", "Oceania", "South America",
];

// GET /api/countries                 -> every country
// GET /api/countries?continent=Asia  -> only that continent
export async function listCountries(req, res) {
  const { continent } = req.query;

  if (continent !== undefined && !CONTINENTS.includes(continent)) {
    throw new HttpError(400, `continent must be one of: ${CONTINENTS.join(", ")}`);
  }

  const countries = await Country.findAll(continent ?? null);
  res.json({ success: true, data: { count: countries.length, countries } });
}

// GET /api/countries/search?q=ind&limit=8
export async function searchCountries(req, res) {
  // Query-string values can be arrays or objects (?q=a&q=b), so make sure
  // we really have a string before using it.
  const raw = typeof req.query.q === "string" ? req.query.q : "";
  const q = raw.trim();

  if (q.length > 50) {
    throw new HttpError(400, "Search text must be 50 characters or fewer.");
  }

  // Limit must be a whole number from 1 to 20 (default 8).
  let limit = 8;
  if (req.query.limit !== undefined) {
    limit = Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new HttpError(400, "limit must be a whole number from 1 to 20.");
    }
  }

  // Empty search is not an error: just nothing to show yet.
  const results = q ? await Country.search(q, limit) : [];
  res.json({ success: true, data: { query: q, count: results.length, results } });
}

// GET /api/countries/:code
export async function getCountry(req, res) {
  const code = req.params.code.toUpperCase();

  // Validate the shape BEFORE touching the database.
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new HttpError(400, "Country code must be exactly 2 letters, e.g. IN");
  }

  const country = await Country.findByCode(code);
  if (!country) {
    throw new HttpError(404, `No country with code ${code}`);
  }
  res.json({ success: true, data: country });
}