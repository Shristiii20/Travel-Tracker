import { isValidDateString } from "./dates.js";

const str = (v) => (typeof v === "string" ? v : "");

/**
 * Validate the trip form. Returns { errors, values }:
 *   errors: { field: "message" }  (empty object means valid)
 *   values: cleaned input, also used to re-fill the form after an error
 */
export function validateTrip(body) {
  const values = {
    countryCode: str(body.countryCode).trim().toUpperCase(),
    title: str(body.title).trim(),
    startDate: str(body.startDate).trim(),
    endDate: str(body.endDate).trim(),
    rating: str(body.rating).trim(),
    notes: str(body.notes).replace(/\r\n/g, "\n").trim(),
  };
  const errors = {};

  if (!/^[A-Z]{2}$/.test(values.countryCode)) {
    errors.countryCode = "Please choose a country.";
  }

  if (values.title.length < 1 || values.title.length > 100) {
    errors.title = "Give the trip a title (1-100 characters).";
  }

  if (!isValidDateString(values.startDate)) {
    errors.startDate = "Enter a valid start date.";
  } else if (values.startDate < "1900-01-01") {
    errors.startDate = "Start date is too far in the past.";
  } else if (values.startDate > `${new Date().getUTCFullYear() + 10}-12-31`) {
    errors.startDate = "Start date is too far in the future.";
  }

  if (values.endDate) {
    if (!isValidDateString(values.endDate)) {
      errors.endDate = "Enter a valid end date, or leave it empty.";
    } else if (!errors.startDate && values.endDate < values.startDate) {
      errors.endDate = "The end date cannot be before the start date.";
    }
  }

  if (values.rating) {
    if (!/^[1-5]$/.test(values.rating)) errors.rating = "Rating must be from 1 to 5.";
  }

  if (values.notes.length > 5000) {
    errors.notes = "Notes can be at most 5000 characters.";
  }

  return { errors, values };
}