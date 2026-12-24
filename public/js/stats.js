// =====================================================================
// stats.js: draws the charts on the Stats page with Chart.js.
// Chart.js itself is loaded by a normal <script> tag (global `Chart`).
// Data comes from <script id="chart-data"> written by the server.
// Colors are read from the CSS variables of the active theme, so the
// charts match whichever of the six themes the user picked.
// =====================================================================

const data = JSON.parse(document.getElementById("chart-data").textContent);

// ---------- Theme colors ----------
const css = getComputedStyle(document.documentElement);
const cssVar = (name) => css.getPropertyValue(name).trim();

const colors = {
  text: cssVar("--text-color"),
  muted: cssVar("--muted-color"),
  grid: cssVar("--border-color"),
  visited: cssVar("--map-color") || cssVar("--primary-color"),
  planning: "#8b5cf6",   // same colors the map uses
  bucket: "#f59e0b",
};

// ---------- Global defaults ----------
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

Chart.defaults.color = colors.muted;
Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
Chart.defaults.borderColor = colors.grid;
Chart.defaults.animation = reduceMotion ? false : { duration: 600 };
Chart.defaults.maintainAspectRatio = false; // chart fills the sized .chart-box
Chart.defaults.plugins.tooltip.padding = 10;

// Whole numbers only on a count axis (no "1.5 trips").
const countAxis = {
  beginAtZero: true,
  ticks: { precision: 0 },
  grid: { color: colors.grid },
};

// ---------- 1. Countries by continent (stacked, horizontal) ----------
const continentCanvas = document.getElementById("chart-continents");
if (continentCanvas) {
  const rows = data.continents;
  new Chart(continentCanvas, {
    type: "bar",
    data: {
      labels: rows.map((r) => r.continent),
      datasets: [
        { label: "Visited", data: rows.map((r) => r.visited), backgroundColor: colors.visited },
        { label: "Planning", data: rows.map((r) => r.planning), backgroundColor: colors.planning },
        { label: "Bucket list", data: rows.map((r) => r.bucket_list), backgroundColor: colors.bucket },
      ],
    },
    options: {
      indexAxis: "y", // horizontal bars: long continent names stay readable
      scales: {
        x: { ...countAxis, stacked: true },
        y: { stacked: true, grid: { display: false } },
      },
      plugins: {
        legend: { position: "bottom", labels: { color: colors.text } },
        tooltip: {
          callbacks: {
            // Extra line: how many countries the continent has in total.
            afterBody: (items) => `Countries in continent: ${rows[items[0].dataIndex].total}`,
          },
        },
      },
    },
  });
}

// ---------- 2. Trips per year ----------
const yearsCanvas = document.getElementById("chart-years");
if (yearsCanvas) {
  new Chart(yearsCanvas, {
    type: "bar",
    data: {
      labels: data.tripsPerYear.map((r) => String(r.year)),
      datasets: [
        { label: "Trips", data: data.tripsPerYear.map((r) => r.trips), backgroundColor: colors.visited, borderRadius: 4 },
      ],
    },
    options: {
      scales: { x: { grid: { display: false } }, y: countAxis },
      plugins: { legend: { display: false } },
    },
  });
}

// ---------- 3. Rating distribution ----------
const ratingsCanvas = document.getElementById("chart-ratings");
if (ratingsCanvas) {
  new Chart(ratingsCanvas, {
    type: "bar",
    data: {
      labels: data.ratings.map((r) => "★".repeat(r.rating)),
      datasets: [
        { label: "Trips", data: data.ratings.map((r) => r.trips), backgroundColor: colors.bucket, borderRadius: 4 },
      ],
    },
    options: {
      scales: { x: { grid: { display: false } }, y: countAxis },
      plugins: { legend: { display: false } },
    },
  });
}