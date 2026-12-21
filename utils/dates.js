// Dates are handled as plain "YYYY-MM-DD" strings everywhere in the app.
// (A JavaScript Date would drag time zones into something that is just a
// calendar day, and can shift a date by one day.)

// True only for a real calendar date such as 2026-02-28 (rejects 2026-02-30).
export function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const format = (value) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC", // keep the calendar day exactly as stored
  });

// "12 Mar 2026" or "12 Mar 2026 to 20 Mar 2026"
export function formatDateRange(start, end) {
  if (!end || end === start) return format(start);
  return `${format(start)} to ${format(end)}`;
}