import { mix, type CardDesign } from "./design";

/** Whole-card colourways. Each sets stock, inks, edge, strap and backdrop together. */
export type Palette = { name: string; stock: string; ink: string; accent: string; edge: string; strap: string; strap2: string; backdrop: string };
export const PALETTES: Palette[] = [
  { name: "Signal", stock: "#f4f5f2", ink: "#17191c", accent: "#2f5bff", edge: "#2f5bff", strap: "#2f5bff", strap2: "#f4f5f2", backdrop: "#b9c8d6" },
  { name: "Bottle", stock: "#123f36", ink: "#f0e6cf", accent: "#e6b55a", edge: "#e6b55a", strap: "#e6b55a", strap2: "#123f36", backdrop: "#e8a08a" },
  { name: "Tangerine", stock: "#fff3e2", ink: "#3a1d5c", accent: "#ff6a3d", edge: "#ff6a3d", strap: "#3a1d5c", strap2: "#ff6a3d", backdrop: "#ffc53d" },
  { name: "Pool", stock: "#d3f1ff", ink: "#06263d", accent: "#0b84c9", edge: "#ff5e4d", strap: "#ff5e4d", strap2: "#d3f1ff", backdrop: "#8fd6cf" },
  { name: "Rosewater", stock: "#ffd9e4", ink: "#7a0f35", accent: "#f0386b", edge: "#f0386b", strap: "#7a0f35", strap2: "#ffd9e4", backdrop: "#f7b2c6" },
  { name: "Primary", stock: "#2447d8", ink: "#ffe14d", accent: "#ffffff", edge: "#ffe14d", strap: "#ffe14d", strap2: "#2447d8", backdrop: "#8fc4f5" },
  { name: "Graphite", stock: "#22252b", ink: "#eef0f5", accent: "#8f97a6", edge: "#c9ff5a", strap: "#15161a", strap2: "#c9ff5a", backdrop: "#7d6bd6" },
  { name: "Fern", stock: "#e9f0ea", ink: "#10231c", accent: "#0c7a4d", edge: "#0c7a4d", strap: "#0c7a4d", strap2: "#e9f0ea", backdrop: "#9fd3b4" },
  { name: "Claret", stock: "#7a1230", ink: "#f6d58a", accent: "#f6d58a", edge: "#f6d58a", strap: "#7a1230", strap2: "#f6d58a", backdrop: "#e6c3cb" },
  { name: "Midnight", stock: "#14162b", ink: "#e6e8ff", accent: "#cfd4ff", edge: "#8f7bff", strap: "#14162b", strap2: "#cfd4ff", backdrop: "#c3b8f2" },
  { name: "Kiln", stock: "#e9d9c3", ink: "#3b2117", accent: "#b5482a", edge: "#b5482a", strap: "#3b2117", strap2: "#e0a878", backdrop: "#c98b6b" },
  { name: "Lagoon", stock: "#0f3b4c", ink: "#d8fff4", accent: "#2fd6b5", edge: "#2fd6b5", strap: "#2fd6b5", strap2: "#0f3b4c", backdrop: "#f2b8a0" },
  { name: "Grape soda", stock: "#ead9ff", ink: "#33105e", accent: "#7a2ff0", edge: "#7a2ff0", strap: "#33105e", strap2: "#c9a4ff", backdrop: "#b79bf0" },
  { name: "Butter", stock: "#fff0a8", ink: "#2c2a1a", accent: "#e2532f", edge: "#e2532f", strap: "#e2532f", strap2: "#fff0a8", backdrop: "#9ec7d8" },
  { name: "Hi-vis", stock: "#1b1d21", ink: "#f3f6e8", accent: "#ff6b1a", edge: "#ff6b1a", strap: "#ff6b1a", strap2: "#d9dcdf", backdrop: "#c9ccd1" },
  { name: "Sorbet", stock: "#ffe3d3", ink: "#5a1e4a", accent: "#ff7b9c", edge: "#ffb35c", strap: "#ffb35c", strap2: "#ff7b9c", backdrop: "#ffd0a6" },
  { name: "Denim", stock: "#2f4a73", ink: "#f3ead8", accent: "#f0a04b", edge: "#f0a04b", strap: "#f3ead8", strap2: "#2f4a73", backdrop: "#a9c0dc" },
  { name: "Moss", stock: "#434f28", ink: "#f4efd6", accent: "#d9c25a", edge: "#d9c25a", strap: "#2b3319", strap2: "#d9c25a", backdrop: "#cfc9a8" },
  { name: "Cherry cola", stock: "#3a0d14", ink: "#ffe9e3", accent: "#ff3b4e", edge: "#ff3b4e", strap: "#ff3b4e", strap2: "#3a0d14", backdrop: "#f0a7a0" },
  { name: "Newsprint", stock: "#ecebe6", ink: "#111214", accent: "#d81f26", edge: "#111214", strap: "#111214", strap2: "#ecebe6", backdrop: "#a8adb3" },
];
export const applyPalette = (d: CardDesign, p: Palette): CardDesign => ({
  ...d, stock: p.stock, stock2: mix(p.stock, p.accent, 0.42), ink: p.ink, accent: p.accent, edge: p.edge, backdrop: p.backdrop,
  back: { ...d.back, color: p.stock },
  lanyard: { ...d.lanyard, color: p.strap, color2: p.strap2 },
});

/** Seamless-paper colours for the backdrop. */
export const BACKDROPS = [
  "#b9c8d6", "#e9eef0", "#d8d2c4", "#ffc53d", "#ff9a62", "#e8a08a", "#f7b2c6", "#e6c3cb", "#c3b8f2", "#7d6bd6",
  "#8fc4f5", "#2f6bff", "#2b3a67", "#8fd6cf", "#0f7a78", "#9fd3b4", "#6f8f5a", "#1f3b33", "#c98b6b", "#b3292e", "#5a1e4a", "#8c9097", "#24262b",
];
export const INKS = ["#17191c", "#ffffff", "#e0342c", "#ff7a1a", "#ffd23c", "#1f9d57", "#1f7ae0", "#5a3df0", "#f0386b", "#7a4a2b"];
/** Tubes only glow in strong, clear colours. */
export const NEONS = ["#ff2e88", "#ff5a1f", "#ffe600", "#39ff6a", "#19e3ff", "#5b6bff", "#c43bff"];
export const SLIPS_IN = {
  sticky: ["#ffe566", "#ff9fc0", "#9fe3ff", "#b6f09a", "#ffc07a", "#d9c4ff"],
  tape: ["#eedfb4", "#f4f4f0", "#f7b7c8", "#a9d8c8", "#b9c9f2", "#f2c14e"],
  label: ["#cf2430", "#17191c", "#1f57c4", "#1f7d4a", "#d9831f", "#7a3aa8"],
} as const;
export const HIGHLIGHTS = ["#fff04a", "#8dff6a", "#ff9ad5", "#7fe6ff", "#ffb84a"];
