// =====================================================================
// destinations.js: the "add to my list" panel on the map page.
// Listens for "country:select" (fired by map.js and search.js), then
// calls the API:  PUT /api/destinations/:code   and   DELETE ...
// and updates the map through window.TravelMap.
// =====================================================================

const panel = document.getElementById("country-panel");
const hint = document.getElementById("panel-hint");
const nameEl = document.getElementById("panel-name");
const currentEl = document.getElementById("panel-current");
const messageEl = document.getElementById("panel-message");
const removeBtn = document.getElementById("panel-remove");
const closeBtn = document.getElementById("panel-close");
const detailsLink = document.getElementById("panel-details");
const statusButtons = panel.querySelectorAll(".status-btn");

const LABELS = { visited: "Visited", planning: "Planning", bucket_list: "Bucket list" };

let currentCode = null;
let busy = false; // true while a request is in flight

// ---------- Rendering ----------
function render() {
  const status = window.TravelMap.getStatus(currentCode);
  nameEl.textContent = window.TravelMap.getName(currentCode);
  detailsLink.href = `/countries/${currentCode}`;
  currentEl.textContent = status ? `On your list: ${LABELS[status]}` : "Not on your list yet";

  statusButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.status === status));
    btn.disabled = busy;
  });
  removeBtn.hidden = !status;
  removeBtn.disabled = busy;
}

function openPanel(code) {
  currentCode = code;
  messageEl.textContent = "";
  messageEl.classList.remove("is-error");
  render();
  panel.hidden = false;
  hint.hidden = true;
  // Make sure the panel is visible on small screens.
  panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function closePanel() {
  panel.hidden = true;
  hint.hidden = false;
  currentCode = null;
  window.TravelMap.clearSelected();
}

function showMessage(text, isError = false) {
  messageEl.textContent = text;
  messageEl.classList.toggle("is-error", isError);
}

// ---------- API ----------
async function callApi(method, body) {
  const res = await fetch(`/api/destinations/${encodeURIComponent(currentCode)}`, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  // Session expired: send the user to the login page.
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Please log in again.");
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(payload?.error?.message || "Something went wrong. Please try again.");
  }
  return payload.data;
}

// Run one change: lock the buttons, call the API, update the map, report the result.
async function change(method, body, successText) {
  if (busy || !currentCode) return;
  busy = true;
  render();
  showMessage("Saving…");

  const code = currentCode;
  try {
    const result = await callApi(method, body);
    window.TravelMap.setStatus(code, result.status); // repaint map + legend counts
    showMessage(successText(window.TravelMap.getName(code)));
  } catch (err) {
    showMessage(err.message, true);
  } finally {
    busy = false;
    if (currentCode) render();
  }
}

// ---------- Events ----------
document.addEventListener("country:select", (event) => openPanel(event.detail.code));

statusButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const status = btn.dataset.status;
    if (window.TravelMap.getStatus(currentCode) === status) return; // already set
    change("PUT", { status }, (name) => `${name} marked as ${LABELS[status]}.`);
  });
});

removeBtn.addEventListener("click", () => {
  change("DELETE", null, (name) => `${name} removed from your list.`);
});

closeBtn.addEventListener("click", closePanel);
panel.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closePanel();
});