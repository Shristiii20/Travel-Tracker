import * as Trip from "../models/tripModel.js";
import * as Country from "../models/countryModel.js";
import { validateTrip } from "../utils/tripValidator.js";
import { formatDateRange } from "../utils/dates.js";
import { HttpError } from "../utils/httpError.js";

// Read :id from the URL. Anything that is not a positive whole number is
// treated as "not found" (no need to tell the visitor why).
function readId(req) {
  if (!/^\d{1,9}$/.test(req.params.id)) throw new HttpError(404, "Trip not found.");
  return Number(req.params.id);
}

// Load a trip that must belong to the logged-in user, or answer 404.
// (404 rather than 403, so nobody can find out which ids exist.)
async function loadTrip(req) {
  const trip = await Trip.findOwned(req.user.id, readId(req));
  if (!trip) throw new HttpError(404, "Trip not found.");
  return trip;
}

// Render the create/edit form.
async function renderForm(res, status, { trip = null, values = {}, errors = {} }) {
  const countries = await Country.findAll();
  res.status(status).render("trips/form", {
    title: trip ? "Edit trip" : "New trip",
    active: "trips",
    trip,
    values,
    errors,
    countries,
  });
}

// GET /trips
export async function index(req, res) {
  const trips = await Trip.listByUser(req.user.id);
  res.render("trips/index", { title: "Trips", active: "trips", trips, formatDateRange });
}

// GET /trips/new?country=IN
export async function showNew(req, res) {
  const preset = typeof req.query.country === "string" ? req.query.country.toUpperCase() : "";
  await renderForm(res, 200, { values: { countryCode: /^[A-Z]{2}$/.test(preset) ? preset : "" } });
}

// POST /trips
export async function create(req, res) {
  const { errors, values } = validateTrip(req.body);

  // The country must exist (answer with a form error, not a database error).
  if (!errors.countryCode && !(await Country.findByCode(values.countryCode))) {
    errors.countryCode = "Please choose a country from the list.";
  }
  if (Object.keys(errors).length > 0) return renderForm(res, 400, { values, errors });

  const id = await Trip.create(req.user.id, values);
  res.redirect(`/trips/${id}`);
}

// GET /trips/:id
export async function show(req, res) {
  const trip = await loadTrip(req);
  res.render("trips/show", { title: trip.title, active: "trips", trip, formatDateRange });
}

// GET /trips/:id/edit
export async function showEdit(req, res) {
  const trip = await loadTrip(req);
  await renderForm(res, 200, {
    trip,
    values: {
      countryCode: trip.country_code,
      title: trip.title,
      startDate: trip.start_date,
      endDate: trip.end_date || "",
      rating: trip.rating ? String(trip.rating) : "",
      notes: trip.notes || "",
    },
  });
}

// POST /trips/:id
export async function update(req, res) {
  const trip = await loadTrip(req);
  const { errors, values } = validateTrip(req.body);

  if (!errors.countryCode && !(await Country.findByCode(values.countryCode))) {
    errors.countryCode = "Please choose a country from the list.";
  }
  if (Object.keys(errors).length > 0) return renderForm(res, 400, { trip, values, errors });

  const updated = await Trip.update(req.user.id, trip.id, values);
  if (!updated) throw new HttpError(404, "Trip not found.");
  res.redirect(`/trips/${trip.id}`);
}

// POST /trips/:id/delete
export async function destroy(req, res) {
  const removed = await Trip.remove(req.user.id, readId(req));
  if (!removed) throw new HttpError(404, "Trip not found.");
  res.redirect("/trips");
}