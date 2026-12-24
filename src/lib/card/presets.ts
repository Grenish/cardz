import type { CardDesign } from "./design";

type Look = Partial<Omit<CardDesign, "lanyard" | "back" | "fields" | "photo">> & { lanyard?: Partial<CardDesign["lanyard"]>; back?: Partial<Pick<CardDesign["back"], "color" | "paper">> };

/** Starting looks for people who arrive knowing what they want to make: /make?start=<name>. */
export const PRESETS: Record<string, Look> = {
  "business-card": {
    landscape: true, layout: "calling", face: "bodoni", finish: "cotton", print: "press", stock: "#f3efe6", ink: "#1d2a4a", accent: "#1d2a4a",
    edge: "#b3292e", backdrop: "#b3292e", border: "double", pattern: "none", corner: 0.08, shape: "round", lanyard: { on: false }, back: { color: "#f3efe6" },
  },
  "event-pass": {
    landscape: false, layout: "pass", face: "martian", finish: "gloss", print: "ink", stock: "#e9f0ea", ink: "#10231c", accent: "#0c7a4d", edge: "#0c7a4d",
    pattern: "guilloche", border: "none", corner: 0.36, shape: "round", backdrop: "#9fd3b4", back: { color: "#e9f0ea" },
    lanyard: { on: true, color: "#0c7a4d", color2: "#e9f0ea", pattern: "text", text: "BACKSTAGE", metal: "black", width: "wide", join: "crimped", hook: "carabiner" },
  },
  "print-badge": {
    landscape: false, layout: "stack", face: "slab", finish: "soft", print: "raised", stock: "#f4f5f2", ink: "#17191c", accent: "#17191c", edge: "#f4f5f2",
    pattern: "none", border: "none", corner: 0.3, shape: "round", backdrop: "#d8d2c4", back: { color: "#f4f5f2" },
    lanyard: { on: true, color: "#17191c", color2: "#f4f5f2", pattern: "solid", metal: "steel" },
  },
  character: {
    landscape: false, layout: "badge", face: "mona", finish: "acrylic", print: "ink", stock: "#7fd4ea", ink: "#06263d", accent: "#0b5d8c", edge: "#7fd4ea",
    pattern: "contour", border: "none", corner: 0.45, shape: "cut", backdrop: "#e9eef0", back: { color: "#7fd4ea" },
    lanyard: { on: true, color: "#06263d", color2: "#7fd4ea", pattern: "text", text: "STATION NINE", metal: "white", width: "regular", join: "stitched", hook: "carabiner" },
  },
  carbon: {
    landscape: false, layout: "badge", face: "martian", finish: "carbon", print: "rainbow", stock: "#22252b", ink: "#eef0f5", accent: "#3b4150", edge: "#22252b",
    pattern: "halftone", border: "none", corner: 0.34, shape: "round", backdrop: "#7d6bd6", back: { color: "#22252b" },
    lanyard: { on: true, color: "#15161a", color2: "#c9ff5a", pattern: "stripe", metal: "black" },
  },
};

/** Put a look on a card. As with a surprise, nothing typed, drawn or uploaded is touched. */
export function dress(d: CardDesign, look: Look): CardDesign {
  return { ...d, ...look, back: { ...d.back, ...look.back }, lanyard: { ...d.lanyard, ...look.lanyard } };
}
