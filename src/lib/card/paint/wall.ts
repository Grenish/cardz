import { contrast, luminance, mix, type BackItem, type CardDesign } from "../design";
import { DISPLAY, TEXT, type Type } from "../fonts";
import { titleOf } from "../shots";
import { drawPlaced, extent, paper } from "./back";
import { imageFor } from "./images";
import { inkStroke } from "./pens";
import { FLAT, Press, type Ctx } from "./press";
import { boundsOf, setType, widthOf } from "./type";

/** Part of a wall, in centimetres, with y pointing up as it does in the 3D scene. */
export type Area = { l: number; r: number; t: number; b: number };
export const wide = (a: Area) => a.r - a.l;
export const tall = (a: Area) => a.t - a.b;

const lineOf = (d: CardDesign) => [d.fields.role, d.fields.name ? d.fields.company : ""].filter(Boolean).join(", ");

// Canvases round very small type, so everything is drawn in hundredths of a centimetre.
const U = 100;

/** A canvas covering `area`, already painted `color`, with its origin where the scene has it and y pointing down. */
function sheet(area: Area, color: string, px = 2400): Ctx {
  const el = document.createElement("canvas"), k = px / wide(area);
  el.width = px;
  el.height = Math.round(tall(area) * k);
  const c = el.getContext("2d")!;
  c.fillStyle = color;
  c.fillRect(0, 0, el.width, el.height);
  c.scale(k / U, k / U);
  c.translate(-area.l * U, area.t * U);
  return c;
}

type Set = { lines: string[]; size: number; cap: number; low: number; tall: number };
/** Break a name wherever lets it be set largest in the box: between words, or after a hyphen. */
function largest(text: string, f: Type, maxW: number, maxH: number, maxLines = 4): Set {
  const words = (f.caps ? text.toUpperCase() : text).match(/[^\s-]+-?|-/g)?.slice(0, 8) ?? [""], cap = boundsOf("H", f).up;
  let best: Set = { lines: [], size: 0, cap: 0, low: 0, tall: 0 }, score = 0;
  for (let mask = 0; mask < 1 << (words.length - 1); mask++) {
    const lines = [words[0]];
    for (let i = 1; i < words.length; i++) {
      if (mask & (1 << (i - 1))) lines.push(words[i]); else lines[lines.length - 1] += (words[i - 1].endsWith("-") ? "" : " ") + words[i];
    }
    if (lines.length > maxLines) continue;
    const across = Math.max(...lines.map((l) => { const b = boundsOf(l, f); return b.right - b.left; }));
    const low = Math.max(0, boundsOf(lines[lines.length - 1], f).down), high = Math.max(cap, boundsOf(lines[0], f).up);
    const size = Math.min(maxW / across, maxH / (high + low + (lines.length - 1) * f.lead));
    // A name split at its hyphen has to earn it.
    const worth = size * 0.8 ** lines.slice(0, -1).filter((l) => l.endsWith("-")).length;
    if (worth <= score) continue;
    score = worth;
    best = { lines, size, cap: high * size, low: low * size, tall: (high + low + (lines.length - 1) * f.lead) * size };
  }
  return best;
}

/** The loudest colour already on the card that still reads on `on`. */
export function inkFor(d: CardDesign, on: string, need = 2.6): string {
  const pool = [d.accent, ...(d.lanyard.on ? [d.lanyard.color, d.lanyard.color2] : []), d.edge, d.stock, d.ink, d.back.color];
  return pool.find((c) => contrast(c, on) >= need) ?? (luminance(on) > 0.3 ? mix(on, "#000000", 0.78) : mix(on, "#ffffff", 0.88));
}
const vivid = (hex: string) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };
/** What most of the front looks like from across a room. */
export const bodyOf = (d: CardDesign) => (d.layout === "poster" || d.layout === "ticket" ? d.accent : d.stock);
/** The most colourful wall this card would still stand out against. */
export function loudWall(d: CardDesign): string {
  const body = bodyOf(d);
  const pool = [d.backdrop, d.accent, ...(d.lanyard.on ? [d.lanyard.color, d.lanyard.color2] : []), d.edge, d.stock2 !== "#c9d6ff" ? d.stock2 : d.backdrop, d.back.color]
    .filter((c) => c !== body && contrast(c, body) > 1.35);
  return pool.reduce((a, c) => (vivid(c) > vivid(a) + 0.12 ? c : a), d.backdrop);
}

/** The name as large as the wall allows, in the card's own type. Returns the canvas and how tall the lettering is. */
export function paintName(d: CardDesign, area: Area, box: Area, color: string, ink: string, side: "left" | "right") {
  const c = sheet(area, color), f = DISPLAY[d.face], sub = lineOf(d);
  const foot = sub ? 1.25 * U : 0, W = wide(box) * U, H = tall(box) * U - foot;
  const n = largest(titleOf(d), f, W, H);
  const x = (side === "left" ? box.l : box.r) * U, top = -box.t * U + (H - n.tall) / 2;
  c.fillStyle = ink;
  c.textAlign = side;
  setType(c, f, n.size);
  n.lines.forEach((l, i) => {
    const b = boundsOf(l, f), nudge = side === "left" ? -b.left : b.width - b.right;
    c.fillText(l, x + nudge * n.size, top + n.cap + i * f.lead * n.size);
  });
  if (sub) {
    const t = { ...TEXT[d.face], weight: 650 }, size = Math.min(0.66 * U, (W * 0.92) / widthOf(sub, t));
    setType(c, t, size);
    c.fillText(sub, x, top + n.tall + 1.12 * U);
  }
  return c.canvas;
}

/** The name over and over, edge to edge and on a slant, every other line in outline. */
export function paintChorus(d: CardDesign, area: Area, color: string, ink: string, slant: number, shift: number, tallest = 0) {
  const c = sheet(area, color), f = DISPLAY[d.face], src = titleOf(d), text = f.caps ? src.toUpperCase() : src;
  const b = boundsOf(text, f), W = wide(area) * U, H = tall(area) * U;
  const size = tallest ? tallest * U : Math.max(2.5 * U, Math.min(3.9 * U, (W * 0.62) / b.width)), line = size * Math.max(boundsOf("H", f).up * 1.34, f.caps ? 0 : (boundsOf("d", f).up + b.down) * 1.02);
  const gap = size * 0.42, step = b.width * size + gap;
  c.translate(((area.l + area.r) / 2) * U, (-(area.t + area.b) / 2) * U);
  c.rotate((slant * Math.PI) / 180);
  setType(c, f, size);
  c.textAlign = "left";
  c.lineJoin = "round";
  c.lineWidth = Math.max(5, size * 0.016);
  c.fillStyle = c.strokeStyle = ink;
  const R = Math.hypot(W, H) / 2, rows = Math.ceil(R / line) + 1;
  for (let i = -rows; i <= rows; i++) {
    const from = -R - step + ((((i * 0.382 + shift) % 1) + 1) % 1) * step, y = i * line + boundsOf("H", f).up * size / 2;
    for (let x = from; x < R; x += step) if (i % 2) c.strokeText(text, x, y); else c.fillText(text, x, y);
  }
  return c.canvas;
}

/** Bounding box of everything on the back, in face units. */
function reach(items: BackItem[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (x: number, y: number, r: number) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  for (const it of items) {
    if (it.t === "stroke") for (let i = 0; i < it.pts.length; i += 2) take(it.pts[i], it.pts[i + 1], it.size / 2);
    else {
      const { w, h } = extent(it), a = (it.rot * Math.PI) / 180, cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
      x0 = Math.min(x0, it.x - (w * cos + h * sin) / 2); x1 = Math.max(x1, it.x + (w * cos + h * sin) / 2);
      y0 = Math.min(y0, it.y - (w * sin + h * cos) / 2); y1 = Math.max(y1, it.y + (w * sin + h * cos) / 2);
    }
  }
  return { x: x0, y: y0, w: Math.max(60, x1 - x0), h: Math.max(60, y1 - y0) };
}

/** The back of the card as a mural: its paper is the wall, and its drawings fill `box`. */
export function paintMural(d: CardDesign, area: Area, box: Area) {
  const items = d.back.items, r = reach(items), k = Math.min(wide(box) / r.w, (tall(box) / r.h) * 1.12, 0.028);
  const w = wide(area) / k, h = tall(area) / k, p = new Press(w, h, Math.round(2400 * Math.min(1, h / w)));
  p.base(d.back.color, { h: FLAT, r: 200, m: 0 });
  paper(p, d);
  const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
  for (const c of [p.color, p.surf]) c.translate((cx - area.l) / k - (r.x + r.w / 2), (area.t - cy) / k - (r.y + r.h / 2));
  const dark = luminance(d.back.color) < 0.16;
  for (const it of items) if (it.t === "stroke") inkStroke(p, it, dark); else drawPlaced(p, it);
  p.surf.canvas.width = 0;
  return p.color.canvas;
}

/** The photo as a billboard: big round dots of one ink, thinning out towards the card. */
export function paintBillboard(d: CardDesign, area: Area, box: Area, color: string, ink: string, fade: "left" | "right") {
  const c = sheet(area, color), img = d.photo ? imageFor(d.photo) : null;
  if (!img) return c.canvas;
  const n = 74, step = wide(box) / n, rows = Math.ceil(tall(box) / step) + 2, ang = 0.52, cs = Math.cos(ang), sn = Math.sin(ang);
  const probe = document.createElement("canvas"), pw = (probe.width = 220), ph = (probe.height = Math.round((220 * tall(box)) / wide(box)));
  const q = probe.getContext("2d", { willReadFrequently: true })!, s = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
  q.drawImage(img, (pw - img.naturalWidth * s) / 2, (ph - img.naturalHeight * s) * 0.3, img.naturalWidth * s, img.naturalHeight * s);
  const px = q.getImageData(0, 0, pw, ph).data, tone = new Float32Array(pw * ph);
  for (let i = 0; i < tone.length; i++) tone[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
  const sorted = Float32Array.from(tone).sort(), lo = sorted[Math.floor(sorted.length * 0.03)], hi = Math.max(lo + 0.15, sorted[Math.floor(sorted.length * 0.96)]);
  // Ink makes the shadows on a pale wall and the highlights on a dark one, so nobody comes out as a negative.
  const pale = luminance(color) > luminance(ink), R = Math.ceil(Math.hypot(n, rows) / 2) + 2;
  c.fillStyle = ink;
  c.beginPath();
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const u = 0.5 + (i * cs - j * sn) / n, v = 0.5 + ((i * sn + j * cs) * step) / tall(box);
    if (u < -0.02 || v < -0.02 || u > 1.02 || v > 1.02) continue;
    const at = Math.min(ph - 1, Math.max(0, Math.floor(v * ph))) * pw + Math.min(pw - 1, Math.max(0, Math.floor(u * pw)));
    const t = Math.max(0, Math.min(1, (tone[at] - lo) / (hi - lo))), far = fade === "right" ? 1 - u : u;
    const r = Math.sqrt(pale ? 1 - t : t) * step * 0.72 * Math.min(1, far / 0.34) ** 0.7;
    if (r < step * 0.07) continue;
    const x = (box.l + u * wide(box)) * U, y = -(box.t - v * tall(box)) * U;
    c.moveTo(x + r * U, y);
    c.arc(x, y, r * U, 0, 7);
  }
  c.fill();
  return c.canvas;
}

/** The name in bent glass: the light it throws on the wall, and the tubes themselves. */
export function paintNeon(d: CardDesign, area: Area, box: Area, color: string, light: string, side: "left" | "right") {
  const f = DISPLAY[d.face], n = largest(titleOf(d), f, wide(box) * U, tall(box) * U), x = (side === "left" ? box.l : box.r) * U;
  const top = -box.t * U + (tall(box) * U - n.tall) / 2, bore = Math.max(9, n.size * 0.034);
  const halo = sheet(area, color), tubes = sheet(area, "#000000");
  tubes.save();
  tubes.setTransform(1, 0, 0, 1, 0, 0);
  tubes.clearRect(0, 0, tubes.canvas.width, tubes.canvas.height);
  tubes.restore();
  const write = (c: Ctx, w: number) => {
    setType(c, f, n.size);
    c.textAlign = side;
    c.lineJoin = c.lineCap = "round";
    c.lineWidth = w;
    n.lines.forEach((l, i) => { const b = boundsOf(l, f); c.strokeText(l, x + (side === "left" ? -b.left : b.width - b.right) * n.size, top + n.cap + i * f.lead * n.size); });
  };
  halo.strokeStyle = halo.shadowColor = light;
  halo.globalCompositeOperation = "lighter";
  // Only the glow lands on the wall. The tube that makes it is drawn far off to one side.
  halo.shadowOffsetX = 9000;
  halo.setTransform(new DOMMatrix([1, 0, 0, 1, -9000, 0]).multiply(halo.getTransform()));
  for (const [blur, alpha] of [[420, 0.75], [170, 0.6], [60, 0.5]] as const) { halo.shadowBlur = blur; halo.globalAlpha = alpha; write(halo, bore * 2.2); }
  tubes.strokeStyle = light;
  write(tubes, bore);
  tubes.strokeStyle = mix(light, "#ffffff", 0.78);
  write(tubes, bore * 0.42);
  return { halo: halo.canvas, tubes: tubes.canvas, middle: [(box.l + box.r) / 2, (box.t + box.b) / 2] as const };
}
