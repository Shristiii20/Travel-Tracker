import * as Stats from "../models/statsModel.js";
import { toSafeJson } from "../utils/safeJson.js";

// Fill in years with no trips (e.g. 2021 and 2023 with 2022 missing) so the
// chart's x-axis is a continuous timeline, not a list of years with gaps.
function fillYears(rows) {
  if (rows.length === 0) return [];
  const byYear = new Map(rows.map((r) => [r.year, r.trips]));
  const first = rows[0].year;
  const last = rows[rows.length - 1].year;
  const filled = [];
  for (let year = first; year <= last; year += 1) {
    filled.push({ year, trips: byYear.get(year) ?? 0 });
  }
  return filled;
}

// Make sure every star value from 1 to 5 is present (missing ones are 0).
function fillRatings(rows) {
  const byRating = new Map(rows.map((r) => [r.rating, r.trips]));
  return [1, 2, 3, 4, 5].map((rating) => ({ rating, trips: byRating.get(rating) ?? 0 }));
}

// GET /stats
export async function showStats(req, res) {
  const userId = req.user.id;

  // Six independent queries: run them all at the same time.
  const [summary, continents, perYear, ratings, tripSummary, topCountries] = await Promise.all([
    Stats.getSummary(userId),
    Stats.byContinent(userId),
    Stats.tripsPerYear(userId),
    Stats.ratingDistribution(userId),
    Stats.tripSummary(userId),
    Stats.topCountries(userId),
  ]);

  const hasCountries = summary.visited + summary.planning + summary.bucket_list > 0;
  const hasTrips = tripSummary.trips > 0;

  res.render("stats", {
    title: "Stats",
    active: "stats",
    summary,
    tripSummary,
    topCountries,
    hasCountries,
    hasTrips,
    hasRatings: ratings.length > 0,
    chartData: toSafeJson({
      continents,
      tripsPerYear: fillYears(perYear),
      ratings: fillRatings(ratings),
    }),
  });
}