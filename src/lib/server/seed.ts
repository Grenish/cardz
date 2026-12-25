import { DEFAULT_DESIGN, rng, seedOf, type BackItem, type CardDesign, type Fields, type Hand, type Note, type Pen, type StickerId, type Vinyl } from "@/lib/card/design";
import type { Sql } from "./db";

/**
 * Sample cards for a new database, so the wall isn't bare on first run.
 * The guides link to them by id.
 * The people are invented, use example.com addresses, and are labelled
 * "Sample" wherever they appear.
 */
type Pt = [number, number];
let n = 0;
const id = () => `s${(n++).toString(36)}`;

/** Resample a path and give it the slight wander of a real hand. */
function pen(points: Pt[], color: string, size: number, kind: Pen = "marker", wobble = 2.4): BackItem {
  const r = rng(points.length * 7919 + Math.round(points[0][0] * 13 + points[0][1]));
  const pts: number[] = [];
  let wx = 0, wy = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1];
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 9));
    for (let s = 0; s < steps; s++) {
      wx = wx * 0.85 + (r() - 0.5) * wobble;
      wy = wy * 0.85 + (r() - 0.5) * wobble;
      pts.push(Math.round(ax + ((bx - ax) * s) / steps + wx), Math.round(ay + ((by - ay) * s) / steps + wy));
    }
  }
  const [lx, ly] = points[points.length - 1];
  pts.push(Math.round(lx), Math.round(ly));
  return { id: id(), t: "stroke", pen: kind, color, size, pts };
}
const curve = (f: (t: number) => Pt, steps = 60): Pt[] => Array.from({ length: steps + 1 }, (_, i) => f(i / steps));
const ring = (x: number, y: number, rx: number, ry = rx, turns = 1.06, from = -1.4) =>
  curve((t) => [x + Math.cos(from + t * turns * 6.283) * rx, y + Math.sin(from + t * turns * 6.283) * ry]);
const note = (text: string, x: number, y: number, size: number, color: string, hand: Hand = "caveat", rot = 0, on: Pick<Note, "slip" | "slipColor"> = {}): BackItem =>
  ({ id: id(), t: "note", text, hand, color, x, y, size, rot, ...on });
const stick = (src: StickerId, x: number, y: number, size: number, rot = 0, vinyl?: Vinyl): BackItem =>
  ({ id: id(), t: "sticker", src, x, y, size, rot, ...(vinyl && { vinyl }) });

const daisy = (x: number, y: number, s: number, color: string, k: Pen = "marker") => [
  pen(curve((t) => { const a = t * 6.283; const r = s * (0.55 + 0.45 * Math.abs(Math.sin(a * 3))); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }, 110), color, s * 0.1, k),
  pen(ring(x, y, s * 0.2), color, s * 0.1, k),
  pen(curve((t) => [x + Math.sin(t * 2.4) * s * 0.35, y + s + t * s * 1.9], 20), color, s * 0.1, k),
  pen(curve((t) => [x + s * 0.3 + Math.sin(t * 3.1) * s * 0.5, y + s * 2.1 - t * s * 0.7], 20), color, s * 0.1, k),
];
const spiral = (x: number, y: number, r: number, turns: number, color: string, size: number, k: Pen = "marker") =>
  pen(curve((t) => [x + Math.cos(t * turns * 6.283) * r * t, y + Math.sin(t * turns * 6.283) * r * t], turns * 34), color, size, k);
const starLine = (x: number, y: number, r: number, color: string, size: number, k: Pen = "marker") =>
  pen(Array.from({ length: 6 }, (_, i) => { const a = -1.571 + ((i * 2) % 5) * 1.2566; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as Pt; }), color, size, k);

const mountains = (c: string) => [
  pen([[90, 1010], [270, 690], [380, 860], [560, 520], [910, 1010]], c, 16),
  pen([[482, 668], [548, 716], [590, 660], [640, 706], [668, 690]], c, 12),
  pen(ring(770, 480, 78), c, 14),
  ...[0, 1, 2].map((i) => pen(curve((t) => [140 + i * 60 + t * (640 - i * 90), 1090 + i * 62 + Math.sin(t * 15) * 11]), c, 12)),
];
const sailboat = (c: string) => [
  pen([[270, 900], [760, 900], [660, 1030], [350, 1030], [270, 900]], c, 15),
  pen([[510, 896], [510, 430], [250, 820], [502, 820]], c, 15),
  pen([[536, 500], [730, 820], [540, 820]], c, 15),
  pen(curve((t) => [120 + t * 760, 1100 + Math.sin(t * 22) * 18]), c, 13),
  pen(curve((t) => [200 + t * 600, 1170 + Math.sin(t * 18 + 1) * 16]), c, 13),
];
const faceDoodle = (x: number, y: number, r: number, c: string, k: Pen = "marker") => [
  pen(ring(x, y, r), c, 15, k),
  pen(ring(x - r * 0.36, y - r * 0.2, r * 0.07), c, 20, k),
  pen(ring(x + r * 0.36, y - r * 0.2, r * 0.07), c, 20, k),
  pen(curve((t) => [x - r * 0.5 + t * r, y + r * 0.25 + Math.sin(t * 3.14) * r * 0.32], 24), c, 15, k),
];

type Spec = Partial<Omit<CardDesign, "fields" | "back" | "lanyard">> & {
  fields: Partial<Fields>; back?: Partial<CardDesign["back"]>; lanyard?: Partial<CardDesign["lanyard"]>;
};
const make = (s: Spec): CardDesign => ({
  ...DEFAULT_DESIGN, seed: seedOf(s.fields.name || s.fields.company || ""), ...s,
  fields: { ...DEFAULT_DESIGN.fields, ...s.fields },
  back: { ...DEFAULT_DESIGN.back, ...s.back },
  lanyard: { ...DEFAULT_DESIGN.lanyard, ...s.lanyard },
});

export const samples = (): CardDesign[] => {
  n = 0;
  return [
    make({
      fields: { name: "Odalys Brandt", role: "Letterpress printer", company: "Low Tide Press", email: "odalys@example.com" },
      layout: "monogram", face: "bodoni", finish: "cotton", print: "gold", stock: "#123f36", ink: "#f0e6cf", accent: "#e6b55a",
      pattern: "none", edge: "#e6b55a", corner: 0.12, backdrop: "#e8a08a",
      lanyard: { color: "#123f36", color2: "#e6b55a", pattern: "stripe", metal: "brass", join: "crimped" },
      back: { color: "#123f36", items: [...daisy(300, 520, 150, "#ffffff", "gold"), ...daisy(660, 760, 120, "#ffffff", "gold"), note("press harder", 500, 1370, 150, "#f0e6cf", "caveat", -5)] },
    }),
    make({
      fields: { name: "Dizzy Marlowe", role: "Bingo host", company: "Full House", email: "dizzy@example.com", extra: "Thursdays, 8 till late" },
      layout: "stack", face: "bagel", finish: "glitter", stock: "#e8307f", ink: "#ffffff", accent: "#ffd23f", pattern: "none", edge: "#ffd23f", corner: 0.6,
      backdrop: "#4a1a66", scene: "glow", lanyard: { color: "#ffd23f", color2: "#e8307f", pattern: "stars", metal: "slick", hook: "bolt" },
      back: { color: "#1a1024", items: [
        pen(ring(500, 640, 330, 330, 1.02), "#ff4fa3", 15, "neon", 1), note("two fat ladies", 500, 640, 118, "#ffffff", "sedgwick", -6),
        stick("lips", 290, 1120, 360, -10, "glitter"), stick("crown", 690, 1180, 380, 9, "gold"), stick("sparkles", 760, 300, 230, 0, "holo")] },
    }),
    make({
      fields: { name: "Teo Vansina", role: "Lighting design", company: "Halfshade", email: "teo@example.com", website: "halfshade.example" },
      layout: "spine", face: "mona", finish: "holo", stock: "#dfe5f2", ink: "#16181d", accent: "#16181d", pattern: "none", corner: 0.4,
      backdrop: "#2b3a67", lanyard: { color: "#0e1016", color2: "#dfe5f2", pattern: "text", text: "HALFSHADE", metal: "black", join: "crimped", hook: "carabiner" },
      back: { color: "#dfe5f2", items: [stick("eye", 500, 520, 560, -8), stick("bolt", 280, 1050, 330, 14), stick("star", 710, 1090, 380, -12)] },
    }),
    make({
      fields: { name: "Wren Achterberg", role: "Field recordist", company: "Quiet Hours", email: "wren@example.com", phone: "+31 20 555 0142" },
      layout: "badge", face: "bagel", finish: "soft", stock: "#fff3e2", ink: "#3a1d5c", accent: "#ff6a3d", pattern: "contour", edge: "#ff6a3d",
      backdrop: "#ffc53d", lanyard: { color: "#3a1d5c", color2: "#ff6a3d", pattern: "band", metal: "steel" },
      back: { color: "#fff3e2", items: [...mountains("#3a1d5c"), note("best dawn chorus:\n4:12 am", 500, 1370, 118, "#ff6a3d", "gochi", -3), stick("mushroom", 790, 250, 250, 10)] },
    }),
    make({
      fields: { name: "Anders Quill", role: "Luthier", company: "Quill Strings", email: "anders@example.com", phone: "+47 22 555 014" },
      layout: "stack", face: "slab", finish: "wood", print: "engrave", stock: "#d8ad78", ink: "#3a2212", accent: "#8a4a22", pattern: "none", corner: 0.35,
      backdrop: "#6d8f7a", lanyard: { color: "#2d2a26", color2: "#d8ad78", pattern: "band", metal: "copper", hook: "ring" },
      back: { color: "#d8ad78", paper: "music", items: [
        note("tuned by ear", 500, 620, 170, "#3a2212", "caveat", -4), stick("headphones", 330, 1130, 330, -8, "matte"), stick("cassette", 690, 1180, 370, 7)] },
    }),
    make({
      fields: { name: "Ines Okafor-Lind", role: "Structural engineer", company: "Span & Truss", email: "ines@example.com", phone: "+46 8 555 0177", website: "spantruss.example" },
      layout: "pass", face: "martian", finish: "gloss", stock: "#e9f0ea", ink: "#10231c", accent: "#0c7a4d", pattern: "guilloche", edge: "#ffffff", corner: 0.36,
      backdrop: "#9fd3b4", lanyard: { color: "#0c7a4d", color2: "#e9f0ea", pattern: "solid", metal: "steel", width: "slim" },
      back: { color: "#e9f0ea", paper: "grid", items: [
        pen([[120, 900], [880, 900]], "#10231c", 11, "fine"),
        pen(curve((t) => [120 + t * 760, 900 - Math.sin(t * 3.1416) * 330]), "#10231c", 11, "fine"),
        ...Array.from({ length: 7 }, (_, i) => { const x = 215 + i * 95; return pen([[x, 900], [x, 900 - Math.sin(((x - 120) / 760) * 3.1416) * 330]], "#10231c", 9, "fine"); }),
        note("it stands up!", 500, 1080, 140, "#0c7a4d", "reenie", -2), stick("smile", 780, 300, 260, 12)] },
    }),
    make({
      fields: { name: "Jun Castellanos", role: "Pastry", company: "Third Proof", email: "jun@example.com" },
      layout: "portrait", face: "unbounded", finish: "gloss", stock: "#ffd9e4", ink: "#7a0f35", accent: "#f0386b", pattern: "tiles", edge: "#f0386b", corner: 0.75,
      backdrop: "#f7b2c6", lanyard: { on: false },
      back: { color: "#ffd9e4", items: [stick("cherry", 300, 420, 420, -10), stick("coffee", 690, 640, 380, 8), stick("heart", 350, 960, 300, -14), note("save me\na corner piece", 500, 1290, 112, "#7a0f35", "marker", -4)] },
    }),
    make({
      fields: { name: "Ravi Montague", role: "Projectionist", company: "The Regent", email: "ravi@example.com", extra: "Screen two" },
      layout: "ticket", shape: "ticket", face: "limelight", finish: "cotton", stock: "#f7ead0", ink: "#3b0d12", accent: "#b8202a", pattern: "rays", edge: "#b8202a", corner: 0.5,
      backdrop: "#1f3a4d", scene: "stripes", lanyard: { on: false },
      back: { color: "#f7ead0", paper: "postcard", items: [
        stick("stamp", 800, 230, 240, 4), note("row F.\nbring snacks!", 262, 640, 84, "#3b0d12", "gochi", -4), stick("star", 320, 1200, 300, -12, "gold")] },
    }),
    make({
      fields: { name: "Marek Sung", role: "Bike frames", company: "Lug & Fillet", email: "marek@example.com", phone: "+48 22 555 0110" },
      layout: "monogram", face: "shoulders", finish: "steel", print: "press", stock: "#aeb6bf", ink: "#14171a", accent: "#14171a", pattern: "none", corner: 0.22,
      backdrop: "#d8d2c4", lanyard: { color: "#d3401f", color2: "#ffffff", pattern: "check", metal: "steel", width: "wide" },
      back: { color: "#aeb6bf", items: [
        pen(ring(270, 900, 170), "#14171a", 14), pen(ring(730, 900, 170), "#14171a", 14),
        pen([[270, 900], [400, 640], [650, 640], [480, 900], [270, 900]], "#d3401f", 18), pen([[480, 900], [385, 600]], "#d3401f", 18),
        pen([[730, 900], [636, 575], [720, 560]], "#d3401f", 18), pen([[340, 598], [430, 598]], "#14171a", 20),
        note("no. 41", 500, 1270, 170, "#14171a", "marker")] },
    }),
    make({
      fields: { name: "Ottoline Varga", role: "Saddler", company: "Varga & Hide", email: "ottoline@example.com", phone: "+36 1 555 0163" },
      layout: "calling", face: "bodoni", finish: "leather", print: "gold", stock: "#7a4426", ink: "#f3dcb4", accent: "#e8b45c", pattern: "none", border: "stitch", edge: "#4a2714", corner: 0.4,
      backdrop: "#dcc9a6", lanyard: { color: "#3a1f12", color2: "#e8b45c", pattern: "stripe", metal: "brass", join: "crimped", hook: "ring" },
      back: { color: "#7a4426", items: [
        stick("rosette", 500, 520, 480, -6, "gold"), note("CUT BY HAND", 500, 1010, 92, "#ffffff", "mona", 3, { slip: "label", slipColor: "#1f4a3d" }), note("oil it once a year", 500, 1290, 96, "#f3dcb4", "apple", -3)] },
    }),
    make({
      fields: { name: "Pilar Nakashima", role: "Marine biologist", company: "Station Nine", email: "pilar@example.com", website: "stationnine.example" },
      layout: "badge", face: "mona", finish: "acrylic", stock: "#7fd4ea", ink: "#06263d", accent: "#0b5d8c", pattern: "contour", corner: 0.5,
      backdrop: "#e9eef0", lanyard: { color: "#0b5d8c", color2: "#bff0ff", pattern: "text", text: "STATION NINE", metal: "white", hook: "carabiner" },
      back: { color: "#7fd4ea", items: [stick("wave", 700, 1230, 380, 8), stick("ghost", 300, 1260, 300, -8)] },
    }),
    make({
      fields: { name: "Caspian Roe", role: "Bookbinder", company: "Roe & Daughter", email: "caspian@example.com", phone: "+44 20 7946 0133" },
      landscape: true, layout: "calling", face: "bodoni", finish: "cotton", print: "press", stock: "#f3efe6", ink: "#1d2a4a", accent: "#1d2a4a", pattern: "none",
      edge: "#b3292e", corner: 0.05, backdrop: "#b3292e", lanyard: { on: false },
      back: { color: "#1d2a4a", items: [starLine(330, 480, 200, "#ffffff", 13, "silver"), spiral(1080, 500, 230, 5, "#ffffff", 13, "silver"), note("read more, scroll less", 793, 880, 130, "#f3efe6", "caveat", -2)] },
    }),
    make({
      fields: { name: "Safiya Dunn", role: "Kites", company: "Up There", email: "safiya@example.com" },
      layout: "spine", face: "shoulders", finish: "soft", stock: "#2447d8", ink: "#ffe14d", accent: "#ffffff", pattern: "rays", edge: "#ffe14d", corner: 0.3,
      backdrop: "#8fc4f5", lanyard: { color: "#ffe14d", color2: "#2447d8", pattern: "band", metal: "steel" },
      back: { color: "#ffe14d", items: [...sailboat("#2447d8"), stick("rainbow", 690, 300, 380, 6), note("wind: yes", 500, 1360, 170, "#2447d8", "marker", -3)] },
    }),
    make({
      fields: { name: "Thea Lindholm", role: "Stone carver", company: "Cold Chisel", email: "thea@example.com", website: "coldchisel.example" },
      layout: "monogram", face: "bodoni", finish: "marble", print: "black", stock: "#f3f2ef", ink: "#1c1d21", accent: "#1c1d21", pattern: "none", corner: 0.15,
      backdrop: "#c7b7e8", lanyard: { color: "#17181b", color2: "#f3f2ef", pattern: "solid", metal: "black", join: "crimped", hook: "bolt" },
      back: { color: "#f3f2ef", items: [
        note("measure twice,\nswear once", 430, 540, 104, "#2b2b2b", "gochi", -5, { slip: "sticky", slipColor: "#ffd84d" }),
        ...faceDoodle(560, 1080, 220, "#3b3b40", "pencil"), note("thea", 720, 1420, 96, "#ffffff", "marker", 4, { slip: "tape", slipColor: "#7a5cff" })] },
    }),
    make({
      fields: { name: "Bram Oyelaran", role: "Synth repair", company: "Slow Attack", email: "bram@example.com", website: "slowattack.example" },
      layout: "badge", face: "martian", finish: "carbon", print: "rainbow", stock: "#22252b", ink: "#eef0f5", accent: "#22252b", pattern: "halftone", corner: 0.34,
      backdrop: "#7d6bd6", lanyard: { color: "#15161a", color2: "#c9ff5a", pattern: "stripe", metal: "black" },
      back: { color: "#22252b", items: [stick("disc", 500, 560, 640, 0), pen(curve((t) => [110 + t * 780, 1130 + Math.sin(t * 19) * 90 * Math.sin(t * 3.14)], 160), "#c9ff5a", 15), note("turn it down\nto turn it up", 500, 1370, 110, "#eef0f5", "gochi", 2)] },
    }),
    make({
      fields: { name: "Lotte Imani", role: "Illustrator", company: "", email: "lotte@example.com", website: "lotte.example" },
      layout: "portrait", face: "bagel", finish: "cotton", print: "raised", stock: "#fbfaf5", ink: "#191a1c", accent: "#19a7a0", pattern: "halftone", edge: "#ff7a3d", corner: 0.55,
      backdrop: "#ff9a62", lanyard: { color: "#19a7a0", color2: "#fbfaf5", pattern: "solid", metal: "copper", width: "slim", hook: "carabiner" },
      back: { color: "#fbfaf5", items: [...faceDoodle(310, 480, 170, "#ff5a1f"), ...faceDoodle(700, 640, 130, "#19a7a0"), ...faceDoodle(360, 930, 110, "#7a3df0"), ...daisy(690, 960, 110, "#f0386b"), note("draw one too!", 480, 1400, 140, "#191a1c", "gochi", -4)] },
    }),
    make({
      fields: { name: "Kit Adeyemi", role: "Skate coach", company: "Wheelhouse", email: "kit@example.com" },
      layout: "poster", face: "shoulders", finish: "gloss", stock: "#fff6d8", ink: "#14161c", accent: "#2438ff", pattern: "terrazzo", border: "band", edge: "#ff5a36", shape: "scoop", corner: 0.45,
      backdrop: "#ff7a52", scene: "dots", lanyard: { color: "#fff6d8", color2: "#2438ff", pattern: "chevron", metal: "blue", width: "wide", hook: "carabiner" },
      back: { color: "#14161c", items: [
        spiral(500, 520, 330, 3, "#ff5a36", 34, "spray"), stick("skateboard", 500, 560, 560, -18), stick("flame", 270, 1080, 300, -8, "holo"), stick("peace", 700, 1090, 290, 10),
        note("fall better", 500, 1390, 170, "#fff6d8", "sedgwick", -4)] },
    }),
    make({
      fields: { name: "Ezra Holm", role: "Astronomy club", company: "Darkfield Society", email: "ezra@example.com" },
      layout: "calling", face: "unbounded", finish: "soft", print: "silver", stock: "#14162b", ink: "#e6e8ff", accent: "#cfd4ff", pattern: "guilloche", edge: "#8f7bff", corner: 0.45,
      backdrop: "#c3b8f2", lanyard: { color: "#14162b", color2: "#cfd4ff", pattern: "stripe", metal: "steel" },
      back: { color: "#14162b", items: [
        pen([[180, 380], [330, 300], [470, 390], [610, 480], [640, 660], [840, 690], [860, 520], [610, 480]], "#ffffff", 9, "silver"),
        ...([[180, 380], [330, 300], [470, 390], [610, 480], [640, 660], [840, 690], [860, 520]] as Pt[]).map(([x, y]) => starLine(x, y, 26, "#ffffff", 8, "silver")),
        stick("planet", 330, 980, 440, -10), note("clear skies", 560, 1360, 160, "#e6e8ff", "caveat", -4)] },
    }),
    make({
      fields: { name: "Noor Vestergaard", role: "Night baker", company: "Rye Oh Rye", email: "noor@example.com", phone: "+45 70 55 01 90" },
      layout: "pass", face: "shoulders", finish: "cotton", stock: "#f6e7c8", ink: "#4a2412", accent: "#c4561d", pattern: "rays", edge: "#c4561d", corner: 0.2,
      backdrop: "#6f8f5a", lanyard: { color: "#f6e7c8", color2: "#c4561d", pattern: "text", text: "RYE OH RYE", metal: "brass" },
      back: { color: "#f6e7c8", paper: "ruled", items: [note("500 g rye\n400 g water\n10 g salt\n14 hours", 460, 560, 150, "#4a2412", "caveat", -2), stick("flame", 740, 1010, 330, 10), pen(curve((t) => [150 + t * 520, 1130 + Math.sin(t * 8) * 8]), "#c4561d", 14)] },
    }),
    make({
      fields: { name: "Dov Marchetti", role: "Stage magic", company: "The Usual Trapdoor", email: "dov@example.com" },
      landscape: true, layout: "spine", face: "bodoni", finish: "gloss", print: "gold", stock: "#7a1230", ink: "#f6d58a", accent: "#f6d58a", pattern: "guilloche", edge: "#f6d58a", corner: 0.35,
      backdrop: "#e6c3cb", lanyard: { color: "#7a1230", color2: "#f6d58a", pattern: "check", metal: "brass", width: "wide", join: "crimped" },
      back: { color: "#7a1230", items: [stick("cat", 330, 540, 430, -9), note("is this\nyour card?", 1010, 520, 230, "#f6d58a", "marker", -4)] },
    }),
  ];
};

export async function seed(sql: Sql) {
  const list = samples();
  for (let i = 0; i < list.length; i++) {
    await sql.query(
      `insert into cards (id, owner_hash, design, listed, sample, created_at)
       values ($1, 'sample', $2::jsonb, true, true, now() - make_interval(hours => $3::int))
       on conflict (id) do nothing`,
      [`sample${String(i + 1).padStart(2, "0")}`, JSON.stringify(list[i]), 24 + i],
    );
  }
}
