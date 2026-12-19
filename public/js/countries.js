// =====================================================================
// countries.js: inline status changes and removal on the "My Countries"
// page. Uses the same API as the map:
//   PUT /api/destinations/:code   and   DELETE /api/destinations/:code
// =====================================================================

const table = document.getElementById("country-table");
const tbody = table?.querySelector("tbody");
const noMatches = document.getElementById("no-matches");
const shownEl = document.getElementById("shown-count");
const messageEl = document.getElementById("list-message");

const LABELS = { visited: "Visited", planning: "Planning", bucket_list: "Bucket list" };
// When a status tab is active, a row that changes status no longer belongs here.
const filterStatus = table?.dataset.filterStatus || "";

function showMessage(text, isError = false) {
  messageEl.textContent = text;
  messageEl.classList.toggle("is-error", isError);
}

// ---------- Counts shown in the tabs ----------
function adjustCount(key, delta) {
  const el = document.querySelector(`[data-count-for="${key}"]`);
  if (el) el.textContent = String(Math.max(0, Number(el.textContent) + delta));
  // The "of N countries" text next to "Showing" follows the All tab.
  if (key === "all") document.getElementById("total-count").textContent = el.textContent;
}

function updateShown() {
  const n = tbody.querySelectorAll("tr").length;
  shownEl.textContent = String(n);
  table.hidden = n === 0;
  noMatches.hidden = n !== 0;
}

// ---------- API ----------
async function callApi(method, code, body) {
  const res = await fetch(`/api/destinations/${encodeURIComponent(code)}`, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    window.location.href = "/login"; // session expired
    throw new Error("Please log in again.");
  }
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(payload?.error?.message || "Something went wrong. Please try again.");
  return payload.data;
}

// ---------- Row helpers ----------
const lockRow = (row, locked) =>
  row.querySelectorAll("select, button").forEach((el) => { el.disabled = locked; });

function setRowStatus(row, status) {
  row.dataset.status = status;
  const select = row.querySelector(".status-select");
  select.value = status;
  select.className = `status-select is-${status}`;
}

function removeRow(row) {
  row.remove();
  updateShown();
}

// ---------- Events (one listener for the whole table) ----------
if (table) {
  // Status dropdown changed.
  tbody.addEventListener("change", async (event) => {
    const select = event.target.closest(".status-select");
    if (!select) return;

    const row = select.closest("tr");
    const { code, name, status: oldStatus } = { ...row.dataset };
    const newStatus = select.value;

    lockRow(row, true);
    showMessage("Saving…");
    try {
      await callApi("PUT", code, { status: newStatus });
      adjustCount(oldStatus, -1);
      adjustCount(newStatus, +1);
      setRowStatus(row, newStatus);
      showMessage(`${name} marked as ${LABELS[newStatus]}.`);
      if (filterStatus && filterStatus !== newStatus) removeRow(row); // no longer matches this tab
    } catch (err) {
      setRowStatus(row, oldStatus); // put the dropdown back
      showMessage(err.message, true);
    } finally {
      if (row.isConnected) lockRow(row, false);
    }
  });

  // Remove button clicked.
  tbody.addEventListener("click", async (event) => {
    const button = event.target.closest(".row-remove");
    if (!button) return;

    const row = button.closest("tr");
    const { code, name, status } = { ...row.dataset };
    if (!window.confirm(`Remove ${name} from your list?`)) return;

    lockRow(row, true);
    showMessage("Removing…");
    try {
      await callApi("DELETE", code);
      adjustCount(status, -1);
      adjustCount("all", -1);
      removeRow(row);
      showMessage(`${name} removed from your list.`);
    } catch (err) {
      lockRow(row, false);
      showMessage(err.message, true);
    }
  });
}