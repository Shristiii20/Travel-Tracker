import * as Destination from "../models/destinationModel.js";
import * as Stats from "../models/statsModel.js";
import { CONTINENTS } from "../utils/continents.js";
import { DESTINATION_STATUSES } from "../utils/statuses.js";

const STATUS_LABELS = { visited: "Visited", planning: "Planning", bucket_list: "Bucket list" };

// Take a query-string value only if it is a string (?x=a&x=b gives an array).
const asString = (value) => (typeof value === "string" ? value.trim() : "");

// Read the filters from the URL. Anything invalid is ignored (falls back to
// "no filter") instead of showing an error page for a hand-edited URL.
function readFilters(query) {
  const status = asString(query.status);
  const continent = asString(query.continent);
  const sort = asString(query.sort);
  const q = asString(query.q).slice(0, 50);

  return {
    status: DESTINATION_STATUSES.includes(status) ? status : "",
    continent: CONTINENTS.includes(continent) ? continent : "",
    sort: Destination.SORT_KEYS.includes(sort) ? sort : "name",
    q,
  };
}

// Build a /countries?... link that keeps the other filters.
function buildHref(filters, overrides = {}) {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (merged.status) params.set("status", merged.status);
  if (merged.continent) params.set("continent", merged.continent);
  if (merged.q) params.set("q", merged.q);
  if (merged.sort && merged.sort !== "name") params.set("sort", merged.sort);
  const qs = params.toString();
  return qs ? `/countries?${qs}` : "/countries";
}

// GET /countries
export async function showCountries(req, res) {
  const filters = readFilters(req.query);

  // Two independent queries: run them in parallel.
  const [rows, summary] = await Promise.all([
    Destination.findDetailed(req.user.id, {
      status: filters.status || null,
      continent: filters.continent || null,
      q: filters.q || null,
      sort: filters.sort,
    }),
    Stats.getSummary(req.user.id),
  ]);

  const counts = {
    all: summary.visited + summary.planning + summary.bucket_list,
    visited: summary.visited,
    planning: summary.planning,
    bucket_list: summary.bucket_list,
  };

  // Tabs keep the other filters but change the status.
  const tabs = [
    { key: "", label: "All", count: counts.all },
    ...DESTINATION_STATUSES.map((key) => ({ key, label: STATUS_LABELS[key], count: counts[key] })),
  ].map((tab) => ({
    ...tab,
    active: filters.status === tab.key,
    href: buildHref(filters, { status: tab.key }),
  }));

  res.render("countries", {
    title: "My Countries",
    active: "countries",
    rows,
    filters,
    tabs,
    counts,
    continents: CONTINENTS,
    statuses: DESTINATION_STATUSES.map((key) => ({ key, label: STATUS_LABELS[key] })),
    hasFilters: Boolean(filters.status || filters.continent || filters.q),
    clearHref: buildHref({ sort: filters.sort }, {}),
  });
}