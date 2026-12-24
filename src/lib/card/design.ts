/**
 * The card document. Everything a card is — both faces, its material, its
 * lanyard and the paper it is photographed against — lives in this one JSON
 * value. The painter, the 3D model and the database all read the same shape.
 *
 * Face coordinates: the short edge is always 1000 units, the long edge 1586
 * (ISO 7810 ID-1 proportions), independent of texture resolution.
 */

export const SHORT = 1000;
export const LONG = 1586;

export const LAYOUTS = ["badge", "monogram", "portrait", "poster", "stack", "ticket", "spine", "calling", "pass"] as const;
export const FINISHES = [
  "cotton", "soft", "gloss", "leather", "wood", "marble", "steel", "mirror", "carbon", "holo", "glitter", "acrylic",
] as const;
export const PRINTS = [
  "ink", "raised", "spot", "press", "emboss", "engrave", "gold", "silver", "copper", "black", "tint", "rainbow",
] as const;
export const PATTERNS = [
  "none", "guilloche", "contour", "halftone", "rays", "tiles", "waves", "terrazzo", "stars", "circuit", "weave", "loops",
] as const;
/** How the card's two stock colours meet. */
export const BLENDS = ["flat", "fade", "slant", "glow", "halves"] as const;
/** How the corners are cut. */
export const SHAPES = ["round", "cut", "scoop", "ticket"] as const;
export const BORDERS = ["none", "line", "double", "band", "stitch", "corners"] as const;
export const CROPS = ["frame", "circle", "arch", "leaf"] as const;
export const TONES = ["colour", "mono", "duo", "dots"] as const;
export const FACES = [
  "mona", "bodoni", "shoulders", "martian", "bagel", "unbounded", "syne", "slab", "limelight", "yellowtail", "grenze", "pixelify",
] as const;
export const HANDS = ["caveat", "gochi", "marker", "reenie", "apple", "rock", "sedgwick", "mona", "martian"] as const;
export const PENS = [
  "fine", "marker", "brush", "pencil", "crayon", "highlighter", "spray", "neon", "glitter", "gold", "silver", "rainbow",
] as const;
export const PAPERS = ["blank", "ruled", "grid", "dots", "isometric", "music", "checklist", "postcard"] as const;
export const STRAPS = [
  "solid", "stripe", "band", "check", "chevron", "dots", "stars", "plaid", "camo", "fade", "rainbow", "text",
] as const;
export const METALS = ["steel", "black", "white", "brass", "copper", "rose", "red", "blue", "slick"] as const;
export const WIDTHS = ["slim", "regular", "wide"] as const;
export const JOINS = ["stitched", "crimped"] as const;
export const HOOKS = ["claw", "carabiner", "bolt", "ring"] as const;
export const SCENES = ["plain", "glow", "fade", "grid", "dots", "stripes"] as const;
/** What a note is written on, before it goes on the card. */
export const SLIPS = ["none", "sticky", "tape", "label"] as const;
export const VINYLS = ["gloss", "matte", "holo", "glitter", "gold"] as const;
export const STICKERS = [
  "smile", "cool", "wink", "ghost", "cat", "frog", "bear", "alien", "skull", "robot", "eye", "lips",
  "flower", "sunflower", "tulip", "mushroom", "cactus", "monstera", "clover", "butterfly", "ladybird", "snail", "shell", "wave",
  "coffee", "pizza", "doughnut", "ramen", "avocado", "cherry", "strawberry", "lemon", "egg", "lolly", "sushi", "boba",
  "flame", "bolt", "heart", "star", "rainbow", "sun", "moon", "planet", "rocket", "disc", "cassette", "camera",
  "gamepad", "joystick", "skateboard", "headphones", "crown", "gem", "dice", "eightball", "peace", "yinyang", "sparkles", "balloon",
  "hello", "fragile", "caution", "rosette", "speech", "stamp", "washi", "arrow",
] as const;

/** How the picture that goes with a card's link is taken. */
export const SHOTS = ["headline", "chorus", "ribbon", "flash", "fan", "swarm", "macro", "tower", "burst", "mural", "billboard", "neon"] as const;

export type Shot = (typeof SHOTS)[number];
export type Layout = (typeof LAYOUTS)[number];
export type Finish = (typeof FINISHES)[number];
export type Print = (typeof PRINTS)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Blend = (typeof BLENDS)[number];
export type Shape = (typeof SHAPES)[number];
export type Border = (typeof BORDERS)[number];
export type Crop = (typeof CROPS)[number];
export type Tone = (typeof TONES)[number];
export type Scene = (typeof SCENES)[number];
export type Slip = (typeof SLIPS)[number];
export type Vinyl = (typeof VINYLS)[number];
export type Face = (typeof FACES)[number];
export type Hand = (typeof HANDS)[number];
export type Pen = (typeof PENS)[number];
export type Paper = (typeof PAPERS)[number];
export type StrapPattern = (typeof STRAPS)[number];
export type Metal = (typeof METALS)[number];
export type StrapWidth = (typeof WIDTHS)[number];
/** Strap widths in centimetres. */
export const STRAP_CM: Record<StrapWidth, number> = { slim: 1, regular: 1.5, wide: 2 };
export type Join = (typeof JOINS)[number];
export type Hook = (typeof HOOKS)[number];
export type StickerId = (typeof STICKERS)[number];

export type Fields = {
  name: string;
  initials: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  /** A handle, a city, a booth number: whatever else belongs on the front. */
  extra: string;
};

export type Stroke = {
  id: string;
  t: "stroke";
  pen: Pen;
  color: string;
  size: number;
  /** Flat x,y pairs, whole units. */
  pts: number[];
};
export type Sticker = {
  id: string;
  t: "sticker";
  /** A library sticker, `a:<hash>` for a stored upload, or a data URL while drafting. */
  src: string;
  x: number;
  y: number;
  /** Width of the longest side, in units. */
  size: number;
  rot: number;
  /** How stickers said they were holographic before they had a choice of vinyl. */
  holo?: boolean;
  vinyl?: Vinyl;
  /** Cut right to the picture, without the white border. */
  bare?: boolean;
};
export type Note = {
  id: string;
  t: "note";
  text: string;
  hand: Hand;
  color: string;
  x: number;
  y: number;
  size: number;
  rot: number;
  slip?: Slip;
  slipColor?: string;
};
export type Qr = {
  id: string;
  t: "qr";
  data: string;
  color: string;
  x: number;
  y: number;
  size: number;
  rot: number;
};
export type BackItem = Stroke | Sticker | Note | Qr;
export type Placed = Sticker | Note | Qr;

export type CardDesign = {
  v: 1;
  fields: Fields;
  photo: string | null;
  crop: Crop;
  tone: Tone;
  layout: Layout;
  landscape: boolean;
  face: Face;
  stock: string;
  /** The other end of a two-colour stock. */
  stock2: string;
  blend: Blend;
  ink: string;
  accent: string;
  edge: string;
  pattern: Pattern;
  /** Which of the pattern's endless variations this card has. Fixed, so typing never redraws it. */
  seed: number;
  finish: Finish;
  print: Print;
  /** Corner radius, 0 (square) to 1 (very round). */
  corner: number;
  shape: Shape;
  border: Border;
  back: { color: string; paper: Paper; items: BackItem[] };
  lanyard: {
    on: boolean;
    color: string;
    color2: string;
    pattern: StrapPattern;
    text: string;
    metal: Metal;
    width: StrapWidth;
    join: Join;
    hook: Hook;
  };
  backdrop: string;
  scene: Scene;
  /** Set once someone has chosen their link's picture themselves. */
  shot?: Shot;
};

export const EMPTY_FIELDS: Fields = {
  name: "", initials: "", role: "", company: "", email: "", phone: "", website: "", extra: "",
};

export const DEFAULT_DESIGN: CardDesign = {
  v: 1,
  fields: { ...EMPTY_FIELDS },
  photo: null,
  crop: "frame",
  tone: "colour",
  layout: "badge",
  landscape: false,
  face: "mona",
  stock: "#f4f5f2",
  stock2: "#c9d6ff",
  blend: "flat",
  ink: "#17191c",
  accent: "#2f5bff",
  edge: "#2f5bff",
  pattern: "guilloche",
  seed: 2046,
  finish: "soft",
  print: "ink",
  corner: 0.4,
  shape: "round",
  border: "none",
  back: { color: "#f4f5f2", paper: "blank", items: [] },
  lanyard: { on: true, color: "#2f5bff", color2: "#f4f5f2", pattern: "solid", text: "", metal: "steel", width: "regular", join: "stitched", hook: "claw" },
  backdrop: "#b9c8d6",
  scene: "plain",
};

export const LABELS = {
  layout: { badge: "Badge", monogram: "Monogram", portrait: "Portrait", poster: "Poster", stack: "Big type", ticket: "Ticket", spine: "Spine", calling: "Calling card", pass: "Pass" },
  finish: {
    cotton: "Cotton paper", soft: "Soft-touch", gloss: "Gloss PVC", leather: "Leather", wood: "Wood", marble: "Marble", steel: "Brushed metal",
    mirror: "Mirror", carbon: "Carbon fibre", holo: "Holographic", glitter: "Glitter", acrylic: "Acrylic",
  },
  print: {
    ink: "Flat ink", raised: "Raised ink", spot: "Spot gloss", press: "Letterpress", emboss: "Blind emboss", engrave: "Laser engraved",
    gold: "Gold foil", silver: "Silver foil", copper: "Copper foil", black: "Black foil", tint: "Colour foil", rainbow: "Rainbow foil",
  },
  pattern: {
    none: "None", guilloche: "Guilloché", contour: "Contour", halftone: "Halftone", rays: "Rays", tiles: "Tiles",
    waves: "Waves", terrazzo: "Terrazzo", stars: "Stars", circuit: "Circuit", weave: "Weave", loops: "Loops",
  },
  blend: { flat: "One colour", fade: "Fade", slant: "Slant", glow: "Glow", halves: "Split" },
  shape: { round: "Round", cut: "Cut", scoop: "Scooped", ticket: "Ticket" },
  border: { none: "None", line: "Line", double: "Double", band: "Band", stitch: "Stitched", corners: "Corners" },
  crop: { frame: "Frame", circle: "Circle", arch: "Arch", leaf: "Leaf" },
  tone: { colour: "Colour", mono: "Black & white", duo: "Two-tone", dots: "Newsprint" },
  face: {
    mona: "Mona", bodoni: "Bodoni", shoulders: "Shoulders", martian: "Martian", bagel: "Bagel", unbounded: "Unbounded",
    syne: "Syne", slab: "Alfa Slab", limelight: "Limelight", yellowtail: "Yellowtail", grenze: "Grenze", pixelify: "Pixelify",
  },
  hand: { caveat: "Caveat", gochi: "Gochi", marker: "Marker", reenie: "Reenie", apple: "Cursive", rock: "Scratchy", sedgwick: "Graffiti", mona: "Mona", martian: "Martian" },
  pen: {
    fine: "Fineliner", marker: "Marker", brush: "Calligraphy", pencil: "Pencil", crayon: "Crayon", highlighter: "Highlighter",
    spray: "Spray paint", neon: "Neon", glitter: "Glitter gel", gold: "Gold gel", silver: "Silver gel", rainbow: "Rainbow gel",
  },
  paper: { blank: "Blank", ruled: "Ruled", grid: "Grid", dots: "Dots", isometric: "Isometric", music: "Music", checklist: "Checklist", postcard: "Postcard" },
  strap: {
    solid: "Solid", stripe: "Pinstripe", band: "Bands", check: "Checks", chevron: "Chevrons", dots: "Dots",
    stars: "Stars", plaid: "Plaid", camo: "Camo", fade: "Fade", rainbow: "Rainbow", text: "Text",
  },
  metal: { steel: "Steel", black: "Black", white: "White", brass: "Brass", copper: "Copper", rose: "Rose gold", red: "Red", blue: "Blue", slick: "Oil slick" },
  width: { slim: "Slim", regular: "Regular", wide: "Wide" },
  join: { stitched: "Stitched", crimped: "Metal crimp" },
  hook: { claw: "Lobster claw", carabiner: "Carabiner", bolt: "Bolt snap", ring: "Split ring" },
  scene: { plain: "Plain", glow: "Spotlight", fade: "Fade", grid: "Cutting mat", dots: "Pegboard", stripes: "Stripes" },
  slip: { none: "On the card", sticky: "Sticky note", tape: "Masking tape", label: "Label maker" },
  vinyl: { gloss: "Glossy", matte: "Matte", holo: "Holographic", glitter: "Glitter", gold: "Gold foil" },
} as const;

export function faceSize(d: Pick<CardDesign, "landscape">) {
  return d.landscape ? { w: LONG, h: SHORT } : { w: SHORT, h: LONG };
}

/** Initials as typed, or taken from the first and last words of the name. */
export function initialsOf(f: Fields): string {
  const typed = f.initials.trim();
  if (typed) return typed;
  const words = f.name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const first = [...words[0]][0] ?? "";
  const last = words.length > 1 ? ([...words[words.length - 1]][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** Stable 32-bit hash, used to give each name its own pattern. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(((n >> 16) & 255) / 255) + 0.7152 * f(((n >> 8) & 255) / 255) + 0.0722 * f((n & 255) / 255);
}

/** Text colour that stays readable on `hex`. */
export function readableOn(hex: string): "#121417" | "#ffffff" {
  return luminance(hex) > 0.26 ? "#121417" : "#ffffff";
}

/** Text colour for words laid straight on the backdrop. Some scenes are much darker at the edges than their colour. */
export function readableOnScene(d: Pick<CardDesign, "backdrop" | "scene">, where: "top" | "bottom"): "#121417" | "#ffffff" {
  const dim = d.scene === "glow" ? 0.24 : d.scene === "fade" && where === "bottom" ? 0.38 : 1;
  return luminance(d.backdrop) * dim > 0.26 ? "#121417" : "#ffffff";
}

/** WCAG contrast between two colours. */
export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

export type CardRecord = {
  id: string;
  design: CardDesign;
  listed: boolean;
  sample: boolean;
  createdAt: string;
};

export const randomSeed = () => Math.floor(Math.random() * 0xffffffff);

/** Fill in anything a card saved by an earlier version doesn't have yet. */
export function complete(d: CardDesign): CardDesign {
  return {
    ...DEFAULT_DESIGN,
    ...d,
    fields: { ...EMPTY_FIELDS, ...d.fields },
    // Patterns used to be drawn from the name. Older cards keep the one they had.
    seed: d.seed ?? seedOf(d.fields.name.trim() || d.fields.company),
    back: { ...DEFAULT_DESIGN.back, ...d.back },
    lanyard: { ...DEFAULT_DESIGN.lanyard, ...d.lanyard },
  };
}
