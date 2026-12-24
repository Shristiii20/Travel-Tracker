import * as Country from "../models/countryModel.js";
import * as Destination from "../models/destinationModel.js";
import { toSafeJson } from "../utils/safeJson.js";

// GET /map
export async function showMap(req, res) {
  // Two independent queries: run them in parallel.
  const [countries, destinations] = await Promise.all([
    Country.findAll(),
    Destination.findByUser(req.user.id),
  ]);

  // { "IN": "India", ... }  and  { "IN": "visited", ... }
  const names = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const statuses = Object.fromEntries(destinations.map((d) => [d.country_code, d.status]));

  res.render("map", {
    title: "Map",
    active: "map",
    mapData: toSafeJson({ names, statuses }),
  });
}