import * as Country from "../models/countryModel.js";
import * as Detail from "../models/countryDetailModel.js";
import * as Info from "../services/countryInfoService.js";
import { HttpError } from "../utils/httpError.js";
import { formatDateRange } from "../utils/dates.js";

const STATUS_LABELS = { visited: "Visited", planning: "Planning", bucket_list: "Bucket list" };

// GET /countries/:code
export async function showCountry(req, res) {
  const code = String(req.params.code).toUpperCase();
  // Cheap shape check first, then the database decides if it really exists.
  const country = /^[A-Z]{2}$/.test(code) ? await Country.findByCode(code) : null;
  if (!country) throw new HttpError(404, "Country not found");

  // Our own database and the facts API do not depend on each other.
  const [context, info] = await Promise.all([
    Detail.getUserContext(req.user.id, code),
    Info.getCountryInfo(code),
  ]);

  // Weather needs the capital's coordinates, which come from the facts API,
  // so it has to wait for that answer.
  const weather = info?.coords ? await Info.getWeather(info.coords) : null;

  res.render("country", {
    title: country.name,
    active: "countries",
    country,
    info,
    weather,
    status: context.status,
    statusLabel: STATUS_LABELS[context.status] ?? null,
    trips: context.trips,
    formatDateRange,
  });
}