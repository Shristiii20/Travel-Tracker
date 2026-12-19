// =====================================================================
// map.js: colors the map, shows tooltips, and handles zoom / pan.
// Data comes from <script id="map-data"> written by the server:
//   { names: { IN: "India", ... }, statuses: { IN: "visited", ... } }
// Exposes window.TravelMap for other scripts (search.js, destinations.js).
// Clicking a country (not dragging) fires a "country:select" event on document.
// =====================================================================

const svg = document.getElementById("world-map");
const wrap = document.getElementById("map-wrap");
const tooltip = document.getElementById("map-tooltip");

let data = { names: {}, statuses: {} };
try {
  data = JSON.parse(document.getElementById("map-data").textContent);
} catch {
  console.error("Could not read map data.");
}

const STATUS_LABELS = {
  visited: "Visited",
  planning: "Planning",
  bucket_list: "Bucket list",
};

// ---------- 1. Color the countries ----------
const COUNTRY_CLASSES = Object.keys(STATUS_LABELS).map((s) => `is-${s}`);

// Apply (or clear) the status color of one country on the map.
function paint(el, status) {
  el.classList.remove(...COUNTRY_CLASSES);
  if (status && STATUS_LABELS[status]) el.classList.add(`is-${status}`);
}

// Recount the legend numbers (only countries that exist on the map).
function refreshCounts() {
  const counts = { visited: 0, planning: 0, bucket_list: 0 };
  svg.querySelectorAll(".country").forEach((el) => {
    const status = data.statuses[el.dataset.code];
    if (counts[status] !== undefined) counts[status] += 1;
  });
  Object.entries(counts).forEach(([status, n]) => {
    const el = document.getElementById(`count-${status}`);
    if (el) el.textContent = n;
  });
}

svg.querySelectorAll(".country").forEach((el) => paint(el, data.statuses[el.dataset.code]));
refreshCounts();

let drag = null; // current drag state (declared early: the tooltip code reads it)

// ---------- 2. Tooltip (event delegation: one listener, not 176) ----------
function showTooltip(event) {
  if (drag?.moved) return; // no tooltip while dragging the map
  const country = event.target.closest(".country");
  if (!country) return hideTooltip();

  const code = country.dataset.code;
  const name = data.names[code] || code;
  const status = data.statuses[code];

  // textContent (not innerHTML) so names can never inject HTML.
  tooltip.textContent = name;
  if (status) {
    const small = document.createElement("small");
    small.textContent = STATUS_LABELS[status];
    tooltip.appendChild(small);
  }
  tooltip.hidden = false;

  // Position next to the cursor, kept inside the map box.
  const box = wrap.getBoundingClientRect();
  let x = event.clientX - box.left + 14;
  let y = event.clientY - box.top + 14;
  x = Math.min(x, box.width - tooltip.offsetWidth - 6);
  y = Math.min(y, box.height - tooltip.offsetHeight - 6);
  tooltip.style.left = `${Math.max(6, x)}px`;
  tooltip.style.top = `${Math.max(6, y)}px`;
}
function hideTooltip() {
  tooltip.hidden = true;
}

svg.addEventListener("pointermove", showTooltip);
svg.addEventListener("pointerleave", hideTooltip);

// ---------- 3. Zoom and pan (by changing the SVG viewBox) ----------
// Copy the original viewBox values: svg.viewBox.baseVal is a LIVE object and
// would change every time we zoom.
const { x: fx, y: fy, width: fw, height: fh } = svg.viewBox.baseVal;
const FULL = { x: fx, y: fy, width: fw, height: fh }; // e.g. 0 0 1008 651
const MAX_ZOOM = 12;
let view = { x: FULL.x, y: FULL.y, w: FULL.width, h: FULL.height };

function applyView() {
  // Keep the view inside the map.
  view.x = Math.min(Math.max(view.x, FULL.x), FULL.x + FULL.width - view.w);
  view.y = Math.min(Math.max(view.y, FULL.y), FULL.y + FULL.height - view.h);
  svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
}

// Convert a screen point to SVG coordinates (handles letterboxing).
function toSvgPoint(clientX, clientY) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

// Zoom by `factor` (>1 zooms in) keeping the point (cx, cy) fixed on screen.
function zoomAt(factor, cx, cy) {
  const newW = Math.min(FULL.width, Math.max(FULL.width / MAX_ZOOM, view.w / factor));
  const scale = newW / view.w;
  const newH = view.h * scale;
  view = {
    x: cx - (cx - view.x) * scale,
    y: cy - (cy - view.y) * scale,
    w: newW,
    h: newH,
  };
  applyView();
}

// Zoom around the center of the current view (used by the buttons).
const zoomCenter = (factor) => zoomAt(factor, view.x + view.w / 2, view.y + view.h / 2);

document.getElementById("zoom-in").addEventListener("click", () => zoomCenter(1.5));
document.getElementById("zoom-out").addEventListener("click", () => zoomCenter(1 / 1.5));
document.getElementById("zoom-reset").addEventListener("click", () => {
  view = { x: FULL.x, y: FULL.y, w: FULL.width, h: FULL.height };
  applyView();
});

// Zoom in on one country and flash it so the eye can find it.
// Used by the search box (search.js) through window.TravelMap.
let highlightTimer = null;
function focusCountry(code) {
  const el = svg.querySelector(`.country[data-code="${CSS.escape(code)}"]`);
  if (!el) return false;

  // getBBox() = the country's bounding box in SVG coordinates.
  const box = el.getBBox();
  const aspect = FULL.width / FULL.height;

  // Show the country at about 1/4 of the view, but never zoom in or out
  // beyond the allowed limits.
  const wanted = Math.max(box.width * 4, box.height * 4 * aspect);
  const w = Math.min(FULL.width, Math.max(FULL.width / MAX_ZOOM, wanted));
  const h = w / aspect;

  view = { x: box.x + box.width / 2 - w / 2, y: box.y + box.height / 2 - h / 2, w, h };
  applyView();

  // Bring the shape to the front (SVG draws later elements on top) and pulse it.
  svg.appendChild(el);
  svg.querySelectorAll(".is-highlighted").forEach((n) => n.classList.remove("is-highlighted"));
  el.classList.add("is-highlighted");
  clearTimeout(highlightTimer);
  highlightTimer = setTimeout(() => el.classList.remove("is-highlighted"), 2500);
  return true;
}

// ---------- 4. Selecting and changing countries ----------
const countryEl = (code) => svg.querySelector(`.country[data-code="${CSS.escape(code)}"]`);

// Mark one country as selected and tell the rest of the page about it.
function select(code) {
  const el = countryEl(code);
  if (!el) return;
  svg.querySelectorAll(".is-selected").forEach((n) => n.classList.remove("is-selected"));
  el.classList.add("is-selected");
  svg.appendChild(el); // draw on top so its outline is not hidden by neighbors
  document.dispatchEvent(new CustomEvent("country:select", { detail: { code } }));
}

function clearSelected() {
  svg.querySelectorAll(".is-selected").forEach((n) => n.classList.remove("is-selected"));
}

// Update the stored status (null = removed) and repaint that country.
function setStatus(code, status) {
  if (status) data.statuses[code] = status;
  else delete data.statuses[code];
  const el = countryEl(code);
  if (el) paint(el, status);
  refreshCounts();
}

// Small public API for other scripts on this page.
window.TravelMap = {
  focusCountry,
  select,
  clearSelected,
  setStatus,
  getName: (code) => data.names[code] || code,
  getStatus: (code) => data.statuses[code] || null,
};

// Mouse wheel zoom.
svg.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault(); // don't scroll the page while zooming the map
    const p = toSvgPoint(event.clientX, event.clientY);
    zoomAt(event.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y);
  },
  { passive: false }
);

// Drag to pan.
svg.addEventListener("pointerdown", (event) => {
  drag = {
    startX: event.clientX,
    startY: event.clientY,
    pointerId: event.pointerId,
    view: { ...view },
    moved: false,
  };
  // Note: we do NOT capture the pointer yet. Capturing at pointerdown would
  // make every click land on the <svg> instead of the country that was clicked.
});
svg.addEventListener("pointermove", (event) => {
  if (!drag) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (Math.abs(dx) + Math.abs(dy) > 4) {
    if (!drag.moved) svg.setPointerCapture(drag.pointerId); // capture only once it is a real drag
    drag.moved = true;
    svg.classList.add("is-dragging");
    hideTooltip();
  }
  if (!drag.moved) return;
  const pxPerUnit = svg.getScreenCTM().a; // screen pixels per SVG unit
  view.x = drag.view.x - dx / pxPerUnit;
  view.y = drag.view.y - dy / pxPerUnit;
  applyView();
});
const endDrag = () => {
  svg.classList.remove("is-dragging");
  // Keep `moved` readable for one tick so a later click handler can tell a
  // drag from a real click (used by the click-to-add module).
  setTimeout(() => { drag = null; }, 0);
};
// A click that is not the end of a drag selects the country under the cursor.
svg.addEventListener("click", (event) => {
  if (drag?.moved) return;
  const country = event.target.closest(".country");
  if (country) select(country.dataset.code);
});

svg.addEventListener("pointerup", endDrag);
svg.addEventListener("pointercancel", endDrag);