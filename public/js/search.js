// =====================================================================
// search.js: autocomplete country search for the map page.
// Talks to GET /api/countries/search and uses window.TravelMap (map.js).
// Follows the ARIA "combobox" pattern so it works with keyboard and
// screen readers: Arrow keys move, Enter selects, Escape closes.
// =====================================================================

const input = document.getElementById("country-search");
const list = document.getElementById("search-results");
const status = document.getElementById("search-status");

const STATUS_LABELS = { visited: "Visited", planning: "Planning", bucket_list: "Bucket list" };
const DEBOUNCE_MS = 150;

let results = [];        // current search results
let activeIndex = -1;    // which option is highlighted with the arrow keys
let timer = null;        // debounce timer
let controller = null;   // lets us cancel an older, slower request

// ---------- Rendering ----------
function closeList() {
  list.hidden = true;
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
  activeIndex = -1;
}

// Build the country name with the matched part wrapped in <mark>.
// Uses text nodes (never innerHTML), so country names can't inject HTML.
function highlight(text, query) {
  const frag = document.createDocumentFragment();
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at === -1) {
    frag.append(text);
    return frag;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(at, at + query.length);
  frag.append(text.slice(0, at), mark, text.slice(at + query.length));
  return frag;
}

function render(query) {
  list.replaceChildren();

  if (results.length === 0) {
    const li = document.createElement("li");
    li.className = "search-empty";
    li.textContent = `No countries match "${query}".`;
    list.append(li);
  }

  results.forEach((country, i) => {
    const li = document.createElement("li");
    li.id = `search-option-${i}`;
    li.className = "search-option";
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", "false");
    li.dataset.index = String(i);

    const text = document.createElement("span");
    const name = document.createElement("span");
    name.className = "search-name";
    // If the hit came from an alias (e.g. "UK"), highlight it in the sub-line.
    name.append(country.matched_alias ? country.name : highlight(country.name, query));
    text.append(name);

    const sub = document.createElement("span");
    sub.className = "search-sub";
    if (country.matched_alias) {
      sub.append("Also known as ", highlight(country.matched_alias, query));
    } else {
      sub.textContent = country.continent;
    }
    text.append(sub);
    li.append(text);

    const mapStatus = window.TravelMap.getStatus(country.code);
    if (mapStatus) {
      const badge = document.createElement("span");
      badge.className = `status-badge is-${mapStatus}`;
      badge.textContent = STATUS_LABELS[mapStatus];
      li.append(badge);
    }

    list.append(li);
  });

  list.hidden = false;
  input.setAttribute("aria-expanded", "true");
  // Announce the result count to screen readers.
  status.textContent =
    results.length === 0 ? "No results" : `${results.length} result${results.length === 1 ? "" : "s"} available`;
}

function setActive(index) {
  const options = list.querySelectorAll(".search-option");
  options.forEach((o) => o.setAttribute("aria-selected", "false"));
  activeIndex = index;
  if (index < 0 || index >= options.length) {
    input.removeAttribute("aria-activedescendant");
    return;
  }
  options[index].setAttribute("aria-selected", "true");
  options[index].scrollIntoView({ block: "nearest" });
  input.setAttribute("aria-activedescendant", options[index].id);
}

// ---------- Choosing a result ----------
function choose(country) {
  input.value = country.name;
  closeList();
  window.TravelMap.focusCountry(country.code);
  window.TravelMap.select(country.code); // opens the "add to my list" panel
}

// ---------- Fetching ----------
async function search(query) {
  // Cancel the previous request: if the user types quickly, only the
  // latest request may update the list.
  controller?.abort();
  controller = new AbortController();

  try {
    const res = await fetch(`/api/countries/search?q=${encodeURIComponent(query)}&limit=8`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Search failed (${res.status})`);
    const body = await res.json();
    results = body.data.results;
    render(query);
  } catch (err) {
    if (err.name === "AbortError") return; // a newer search replaced this one
    list.replaceChildren();
    const li = document.createElement("li");
    li.className = "search-empty";
    li.textContent = "Search is unavailable right now. Please try again.";
    list.append(li);
    list.hidden = false;
  }
}

// ---------- Events ----------
input.addEventListener("input", () => {
  clearTimeout(timer);
  const query = input.value.trim();
  if (!query) {
    controller?.abort();
    results = [];
    closeList();
    return;
  }
  // Debounce: wait until the user pauses typing before calling the server.
  timer = setTimeout(() => search(query), DEBOUNCE_MS);
});

input.addEventListener("keydown", (event) => {
  if (list.hidden && event.key !== "Escape") return;

  switch (event.key) {
    case "ArrowDown":
      event.preventDefault();
      setActive(Math.min(activeIndex + 1, results.length - 1));
      break;
    case "ArrowUp":
      event.preventDefault();
      setActive(Math.max(activeIndex - 1, 0));
      break;
    case "Enter":
      event.preventDefault();
      // Enter picks the highlighted option, or the first one if none is highlighted.
      if (results.length) choose(results[activeIndex >= 0 ? activeIndex : 0]);
      break;
    case "Escape":
      closeList();
      break;
  }
});

// Click (or tap) an option. mousedown fires before the input loses focus.
list.addEventListener("mousedown", (event) => {
  const option = event.target.closest(".search-option");
  if (!option) return;
  event.preventDefault();
  choose(results[Number(option.dataset.index)]);
});

// Close the list when focus leaves the search box.
input.addEventListener("blur", () => setTimeout(closeList, 100));
input.addEventListener("focus", () => {
  if (results.length && input.value.trim()) list.hidden = false;
});