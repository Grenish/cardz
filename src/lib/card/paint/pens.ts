import { getStroke } from "perfect-freehand";
import { mix, rng, type Pen, type Stroke } from "../design";
import { FLAT, HOLO, METAL, type Ctx, type Fill, type Press } from "./press";

type Feel = {
  thinning: number; streamline: number;
  /** Roughness, metalness and how far the ink stands off the card (or dents it). */
  r: number; m: number; lift: number;
};
const FEEL: Record<Pen, Feel> = {
  fine: { thinning: 0.35, streamline: 0.42, r: 120, m: 0, lift: -5 },
  marker: { thinning: 0.08, streamline: 0.4, r: 165, m: 0, lift: 0 },
  brush: { thinning: 0, streamline: 0.5, r: 132, m: 0, lift: 0 },
  pencil: { thinning: 0.3, streamline: 0.36, r: 128, m: 0, lift: -4 },
  crayon: { thinning: 0.12, streamline: 0.34, r: 140, m: 0, lift: 9 },
  highlighter: { thinning: 0, streamline: 0.55, r: 0, m: 0, lift: 0 },
  spray: { thinning: 0, streamline: 0.5, r: 176, m: 0, lift: 0 },
  neon: { thinning: 0.05, streamline: 0.5, r: 58, m: 0, lift: 16 },
  glitter: { thinning: 0.25, streamline: 0.42, r: 70, m: 0, lift: 14 },
  gold: { thinning: 0.3, streamline: 0.42, r: 84, m: METAL, lift: 12 },
  silver: { thinning: 0.3, streamline: 0.42, r: 78, m: METAL, lift: 12 },
  rainbow: { thinning: 0.3, streamline: 0.42, r: 62, m: HOLO, lift: 12 },
};
/** Pens that come in one colour. */
const FIXED: Partial<Record<Pen, string>> = { gold: "#e0ae4c", silver: "#dfe3ea", rainbow: "#eceff5" };
export const hasColor = (p: Pen) => !(p in FIXED);
const inkOf = (s: Pick<Stroke, "pen" | "color">) => FIXED[s.pen] ?? s.color;

type Line = Pick<Stroke, "pen" | "size" | "pts">;
const pairs = (pts: number[]) => { const out: [number, number][] = []; for (let i = 0; i < pts.length; i += 2) out.push([pts[i], pts[i + 1]]); return out; };

/** Outline of a hand-drawn line. */
function outlineOf(s: Line, live: boolean, k = 1): Path2D {
  if (s.pen === "brush") return nib(s);
  const f = FEEL[s.pen];
  const ring = getStroke(pairs(s.pts), {
    size: s.size * k, thinning: f.thinning, smoothing: 0.55, streamline: f.streamline, simulatePressure: f.thinning > 0, last: !live,
  });
  const path = new Path2D();
  if (ring.length < 2) return path;
  path.moveTo(ring[0][0], ring[0][1]);
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  path.closePath();
  return path;
}

/** A broad nib held at a fixed angle: thick on one diagonal and hairline on the other. */
function nib(s: Line): Path2D {
  const path = new Path2D(), a = -0.72, ux = Math.cos(a) * s.size * 0.62, uy = Math.sin(a) * s.size * 0.62;
  // The nib is a little thick itself, or strokes along its edge would vanish.
  const ex = -Math.sin(a) * s.size * 0.07, ey = Math.cos(a) * s.size * 0.07;
  let pts = pairs(s.pts);
  for (let round = 0; round < 2 && pts.length > 2; round++) {
    pts = pts.flatMap((p, i) => (i ? [[p[0] * 0.25 + pts[i - 1][0] * 0.75, p[1] * 0.25 + pts[i - 1][1] * 0.75], [p[0] * 0.75 + pts[i - 1][0] * 0.25, p[1] * 0.75 + pts[i - 1][1] * 0.25]] : [p]) as [number, number][]);
  }
  const quad = (q: number[]) => {
    // All wound the same way, so overlapping pieces add up instead of cancelling out.
    const area = (q[2] - q[0]) * (q[5] - q[1]) - (q[4] - q[0]) * (q[3] - q[1]);
    const o = area >= 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
    path.moveTo(q[o[0] * 2], q[o[0] * 2 + 1]);
    for (let i = 1; i < 4; i++) path.lineTo(q[o[i] * 2], q[o[i] * 2 + 1]);
    path.closePath();
  };
  for (const [x, y] of pts.length > 1 ? [pts[0], pts[pts.length - 1]] : pts) quad([x - ux - ex, y - uy - ey, x + ux - ex, y + uy - ey, x + ux + ex, y + uy + ey, x - ux + ex, y - uy + ey]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    quad([ax - ux, ay - uy, ax + ux, ay + uy, bx + ux, by + uy, bx - ux, by - uy]);
    quad([ax - ex, ay - ey, ax + ex, ay + ey, bx + ex, by + ey, bx - ex, by - ey]);
  }
  return path;
}

/** Droplets thrown wide of a spray can's core. The same line always throws the same ones. */
function droplets(s: Line): Path2D {
  const path = new Path2D(), r = rng(((s.pts[0] * 73856093) ^ (s.pts[1] * 19349663)) >>> 0), pts = pairs(s.pts);
  const gap = Math.max(5, s.size * 0.16), R = s.size;
  let left = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
    for (left = i ? left : 0; left <= len || (!i && left === 0); left += gap) {
      const t = len ? left / len : 0;
      for (let n = 0; n < 7; n++) {
        const a = r() * 6.283, d = R * (0.2 + 0.72 * r() ** 0.7), dot = 0.9 + 2.5 * r() ** 3 * (s.size / 46);
        const x = ax + (bx - ax) * t + Math.cos(a) * d, y = ay + (by - ay) * t + Math.sin(a) * d;
        // Only the big ones are ever seen to be round.
        if (dot > 1.7) { path.moveTo(x + dot, y); path.arc(x, y, dot, 0, 6.283); } else path.rect(x - dot, y - dot, dot * 2, dot * 2);
      }
      if (!len) break;
    }
    left -= len;
  }
  return path;
}

const tiles = new Map<string, HTMLCanvasElement>();
const TILE = 256;
/** A repeating patch of texture, `paint` deciding each pixel from two random numbers and a soft noise value. */
function tile(key: string, soft: number, paint: (n: number, a: number, b: number) => [number, number, number, number]): HTMLCanvasElement {
  const hit = tiles.get(key);
  if (hit) return hit;
  const el = document.createElement("canvas");
  el.width = el.height = TILE;
  const c = el.getContext("2d")!, img = c.createImageData(TILE, TILE), r = rng(4099), g = TILE / soft;
  const grid = Float32Array.from({ length: g * g }, () => r());
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const gx = x / soft, gy = y / soft, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const at = (i: number, j: number) => grid[((j + g) % g) * g + ((i + g) % g)];
    const n = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    img.data.set(paint(n, r(), r()), (y * TILE + x) * 4);
  }
  c.putImageData(img, 0, 0);
  if (tiles.size > 24) tiles.delete(tiles.keys().next().value!);
  tiles.set(key, el);
  return el;
}
const channels = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; };
const step = (lo: number, hi: number, v: number) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** Wax and graphite only catch the high spots of the paper. */
function dry(c: Ctx, kind: "crayon" | "pencil", hex: string): CanvasPattern {
  const [r, g, b] = channels(hex);
  return c.createPattern(tile(`${kind}|${hex}`, 4, (n, a) => {
    const v = n * 0.62 + a * 0.38;
    return [r, g, b, 255 * (kind === "crayon" ? 0.25 + 0.75 * step(0.3, 0.46, v) : 0.2 + 0.66 * step(0.32, 0.62, v))];
  }), "repeat")!;
}

/** Loose flakes for glitter: on the colour plate they are paler specks, on the surface plate tiny mirrors. */
export function flecks(c: Ctx, plate: "color" | "surf", hex: string, base = FLAT): CanvasPattern {
  if (plate === "color") {
    const [r, g, b] = channels(hex);
    return c.createPattern(tile(`fleck|${hex}`, 2, (n, a) => {
      const k = n > 0.62 ? 0.34 + a * 0.4 : n < 0.3 ? -0.2 * a : 0;
      const ch = (v: number) => (k > 0 ? v + (255 - v) * k : v * (1 + k));
      return [ch(r), ch(g), ch(b), 255];
    }), "repeat")!;
  }
  return c.createPattern(tile(`fleck-surf|${base}`, 2, (n, a) => (n > 0.55 ? [base + (a - 0.5) * 34, 62 + a * 26, n > 0.68 ? HOLO : METAL, 255] : [base, 78, 0, 255])), "repeat")!;
}

/** Spray is densest over the middle part of its width; every other pen fills all of it. */
const coreOf = (p: Pen) => (p === "spray" ? 0.62 : 1);
const paths = new WeakMap<Stroke, Path2D>();
const drops = new WeakMap<Stroke, Path2D>();
function kept(cache: WeakMap<Stroke, Path2D>, s: Stroke, live: boolean, make: () => Path2D) {
  if (live) return make();
  let p = cache.get(s);
  if (!p) cache.set(s, (p = make()));
  return p;
}

/**
 * Put a line's colour on a 2D canvas whose unit is the card's. The live overlay and the
 * card itself both draw with this, so ink lands exactly as it looked while drawing.
 */
export function drawInk(c: Ctx, s: Stroke, k: number, dark: boolean, live = false) {
  const path = kept(paths, s, live, () => outlineOf(s, live, coreOf(s.pen))), color = inkOf(s);
  c.save();
  c.fillStyle = color;
  switch (s.pen) {
    case "highlighter":
      if (!live) c.globalCompositeOperation = dark ? "source-over" : "multiply";
      c.globalAlpha = live ? 0.6 : dark ? 0.5 : 0.72;
      c.fill(path);
      break;
    case "crayon":
    case "pencil":
      c.fillStyle = dry(c, s.pen, color);
      c.fill(path);
      break;
    case "glitter":
      c.fillStyle = flecks(c, "color", color);
      c.fill(path);
      break;
    case "spray":
      // A soft-edged core, then the overspray.
      c.shadowColor = color;
      c.shadowBlur = s.size * 0.42 * k;
      c.globalAlpha = 0.86;
      c.fill(path);
      c.shadowBlur = 0;
      c.globalAlpha = 0.8;
      c.fill(kept(drops, s, live, () => droplets(s)));
      break;
    case "neon":
      c.shadowColor = color;
      c.shadowBlur = s.size * 2.1 * k;
      c.fillStyle = mix(color, "#ffffff", 0.2);
      c.fill(path);
      c.shadowBlur = s.size * 0.8 * k;
      c.fill(path);
      c.shadowBlur = 0;
      // The tube burns out to white along its middle.
      c.fillStyle = mix(color, "#ffffff", 0.86);
      c.fill(kept(drops, s, live, () => outlineOf(s, live, 0.4)));
      break;
    default:
      c.fill(path);
  }
  c.restore();
}

/** A finished line, on both plates. */
export function inkStroke(p: Press, s: Stroke, dark: boolean) {
  drawInk(p.color, s, p.k, dark);
  if (s.pen === "highlighter") return;
  const f = FEEL[s.pen], path = kept(paths, s, false, () => outlineOf(s, false, coreOf(s.pen)));
  const surf = p.surf;
  surf.save();
  const flat = `rgb(${FLAT},${f.r},${f.m})`;
  const fill: Fill = s.pen === "glitter" ? flecks(surf, "surf", s.color) : flat;
  if (s.pen === "crayon" || s.pen === "pencil") surf.globalAlpha = 0.7;
  surf.fillStyle = fill;
  surf.fill(path);
  if (s.pen === "spray") surf.fill(kept(drops, s, false, () => droplets(s)));
  surf.restore();
  if (f.lift) p.relief((c) => c.fill(path), f.lift, 4);
}
