// Single source of truth for the available themes.
// Used by validation (server) and by the settings page (view).
// The colors themselves live in public/css/main.css under [data-theme="..."].
export const THEMES = [
  { id: "midnight", label: "Midnight", description: "Dark navy with teal" },
  { id: "explorer", label: "Explorer", description: "Parchment and forest green" },
  { id: "ocean", label: "Ocean", description: "Deep sea blues" },
  { id: "sakura", label: "Sakura", description: "Soft pink and plum" },
  { id: "sunset", label: "Sunset", description: "Plum with warm orange" },
  { id: "vintage", label: "Vintage", description: "Aged paper and brown" },
];

export const THEME_IDS = THEMES.map((t) => t.id);
export const DEFAULT_THEME = "midnight";
export const DEFAULT_MAP_COLOR = "#51d6c2";

// Quick preset colors offered next to the color picker.
export const MAP_COLOR_PRESETS = [
  "#51d6c2", "#4cc9f0", "#2563eb", "#84cc16", "#ef476f", "#2f6f4e",
];
