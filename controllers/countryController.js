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