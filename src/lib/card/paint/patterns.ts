import { rng, type Pattern } from "../design";

export type PatternArt = { path: Path2D; mode: "fill" | "stroke"; width: number };
/** An area kept clear for lettering, as [x, y, width, height]. */
export type Clear = readonly [number, number, number, number];
type Make = (w: number, h: number, seed: number, clear: readonly Clear[]) => PatternArt;

const blocked = (clear: readonly Clear[], x: number, y: number, r: number) =>
  clear.some(([cx, cy, cw, ch]) => Math.hypot(x - Math.max(cx, Math.min(cx + cw, x)), y - Math.max(cy, Math.min(cy + ch, y))) < r);

const TAU = Math.PI * 2;

/** Rosettes from phase-shifted envelopes, the way a geometric lathe engraves banknotes. */
const guilloche: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const cx = w * (0.58 + r() * 0.3);
  const cy = h * (0.2 + r() * 0.3);
  const petals = 5 + Math.floor(r() * 7);
  const inner = 2 + Math.floor(r() * 4);
  const R = Math.max(w, h) * 0.62;
  const curves = 34;
  const steps = 420;
  for (let k = 0; k < curves; k++) {
    const p = (k / curves) * TAU;
    const base = 0.16 + 0.84 * (k / curves);
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      const m = base * (1 + 0.17 * Math.sin(petals * a + p) + 0.08 * Math.sin(petals * inner * a - p * 2));
      const x = cx + Math.cos(a) * R * m;
      const y = cy + Math.sin(a) * R * m;
      if (i) path.lineTo(x, y);
      else path.moveTo(x, y);
    }
  }
  return { path, mode: "stroke", width: 2.4 };
};

/** Level curves of a smooth random field (marching squares). */
const contour: Make = (w, h, seed) => {
  const r = rng(seed);
  const waves = Array.from({ length: 7 }, () => ({
    kx: (r() - 0.5) * 8, ky: (r() - 0.5) * 8, p: r() * TAU, a: 0.4 + r() * 0.6,
  }));
  const s = 1 / Math.max(w, h);
  const field = (x: number, y: number) =>
    waves.reduce((v, q) => v + q.a * Math.sin((x * q.kx + y * q.ky) * s * 1.7 + q.p), 0);
  const step = 13;
  const nx = Math.ceil(w / step) + 1;
  const ny = Math.ceil(h / step) + 1;
  const v = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = field(i * step, j * step);
  const path = new Path2D();
  for (let level = -3.4; level <= 3.4; level += 0.27) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = v[j * nx + i] - level, b = v[j * nx + i + 1] - level;
        const c = v[(j + 1) * nx + i + 1] - level, d = v[(j + 1) * nx + i] - level;
        const pts: number[] = [];
        if (a * b < 0) pts.push(i + a / (a - b), j);
        if (b * c < 0) pts.push(i + 1, j + b / (b - c));
        if (d * c < 0) pts.push(i + d / (d - c), j + 1);
        if (a * d < 0) pts.push(i, j + a / (a - d));
        for (let q = 0; q + 3 < pts.length; q += 4) {
          path.moveTo(pts[q] * step, pts[q + 1] * step);
          path.lineTo(pts[q + 2] * step, pts[q + 3] * step);
        }
      }
    }
  }
  return { path, mode: "stroke", width: 4 };
};

const halftone: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const step = 34;
  const ang = 0.35 + r() * 0.5;
  const fx = w * (0.2 + r() * 0.6), fy = h * (0.1 + r() * 0.5);
  const reach = Math.hypot(w, h) * 0.72;
  const n = Math.ceil(Math.hypot(w, h) / step);
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const x = w / 2 + (i * Math.cos(ang) - j * Math.sin(ang)) * step;
      const y = h / 2 + (i * Math.sin(ang) + j * Math.cos(ang)) * step;
      if (x < -step || y < -step || x > w + step || y > h + step) continue;
      const rad = step * 0.62 * Math.max(0, 1 - Math.hypot(x - fx, y - fy) / reach) ** 1.15;
      if (rad < 1.4) continue;
      path.moveTo(x + rad, y);
      path.arc(x, y, rad, 0, TAU);
    }
  }
  return { path, mode: "fill", width: 0 };
};

const rays: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const cx = w * (0.15 + r() * 0.7), cy = h * (0.95 + r() * 0.15);
  const n = 18 + Math.floor(r() * 14);
  const R = Math.hypot(w, h) * 1.3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    path.moveTo(cx, cy);
    path.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    path.lineTo(cx + Math.cos(a + Math.PI / n) * R, cy + Math.sin(a + Math.PI / n) * R);
    path.closePath();
  }
  return { path, mode: "fill", width: 0 };
};

/** Quarter-circles, half-squares and dots on a square grid. */
const tiles: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const s = Math.min(w, h) / 5;
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const kind = Math.floor(r() * 6);
      const q = Math.floor(r() * 4);
      const cx = x + (q === 1 || q === 2 ? s : 0);
      const cy = y + (q > 1 ? s : 0);
      if (kind <= 2) {
        path.moveTo(cx, cy);
        path.arc(cx, cy, s, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2);
        path.closePath();
      } else if (kind === 3) {
        path.moveTo(x, y);
        if (q % 2) { path.lineTo(x + s, y); path.lineTo(x, y + s); } else { path.lineTo(x + s, y + s); path.lineTo(x, y + s); }
        path.closePath();
      } else if (kind === 4) {
        path.moveTo(x + s * 0.8, y + s / 2);
        path.arc(x + s / 2, y + s / 2, s * 0.3, 0, TAU);
      }
    }
  }
  return { path, mode: "fill", width: 0 };
};

/** Seigaiha: overlapping fans of rings, each half hidden behind the row in front. */
const waves: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const R = Math.min(w, h) / (3.4 + Math.floor(r() * 4) * 0.8);
  const rings = 3 + Math.floor(r() * 3);
  const dy = R * 0.5, x0 = -r() * R;
  const rows = Math.ceil(h / dy) + 3;
  for (let j = 0; j < rows; j++) {
    const y = j * dy, odd = j % 2;
    for (let x = x0 + (odd ? R : 0) - R; x < w + R; x += R * 2) {
      for (let q = 0; q < rings; q++) {
        const rad = R * (1 - (q * 0.86) / rings);
        let on = false;
        for (let i = 0; i <= 40; i++) {
          const a = Math.PI + (i / 40) * Math.PI;
          const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
          // Hidden wherever a fan from one of the next two rows covers it.
          const seen = Math.hypot(px - x - R, py - y - dy) > R && Math.hypot(px - x + R, py - y - dy) > R && Math.hypot(px - x, py - y - dy * 2) > R;
          if (seen && on) path.lineTo(px, py);
          else if (seen) path.moveTo(px, py);
          on = seen;
        }
      }
    }
  }
  return { path, mode: "stroke", width: 4.5 };
};

/** Chips of stone thrown into the mix, never quite touching. */
const terrazzo: Make = (w, h, seed, clear) => {
  const r = rng(seed);
  const path = new Path2D();
  const placed: [number, number, number][] = [];
  const want = (w * h) / 5200;
  for (let tries = 0; tries < want * 9 && placed.length < want; tries++) {
    const size = 12 + 62 * r() ** 2.4 * (1 - (0.7 * tries) / (want * 9));
    const x = r() * w, y = r() * h;
    if (placed.some(([a, b, s]) => Math.hypot(a - x, b - y) < s + size + 5) || blocked(clear, x, y, size + 12)) continue;
    placed.push([x, y, size]);
    const n = 4 + Math.floor(r() * 4), a0 = r() * TAU, squash = 0.55 + r() * 0.45, tilt = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + (r() - 0.5) * 0.7) / n) * TAU, d = size * (0.72 + r() * 0.28);
      const u = Math.cos(a) * d, v = Math.sin(a) * d * squash;
      const px = x + u * Math.cos(tilt) - v * Math.sin(tilt), py = y + u * Math.sin(tilt) + v * Math.cos(tilt);
      if (i) path.lineTo(px, py); else path.moveTo(px, py);
    }
    path.closePath();
  }
  return { path, mode: "fill", width: 0 };
};

/** Four-pointed twinkles, with small dots between them. */
const stars: Make = (w, h, seed, clear) => {
  const r = rng(seed);
  const path = new Path2D();
  const placed: [number, number, number][] = [];
  const want = (w * h) / 9000;
  for (let tries = 0; tries < want * 8 && placed.length < want; tries++) {
    const twinkle = placed.length < want * 0.42;
    const size = twinkle ? 18 + 74 * r() ** 2.6 : 4 + r() * 6;
    const x = r() * w, y = r() * h;
    if (placed.some(([a, b, s]) => Math.hypot(a - x, b - y) < (s + size) * 0.86 + 8) || blocked(clear, x, y, size * 0.8 + 14)) continue;
    placed.push([x, y, size]);
    if (!twinkle) { path.moveTo(x + size, y); path.arc(x, y, size, 0, TAU); continue; }
    path.moveTo(x, y - size);
    for (let i = 1; i <= 4; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 2;
      path.quadraticCurveTo(x, y, x + Math.cos(a) * size, y + Math.sin(a) * size);
    }
    path.closePath();
  }
  return { path, mode: "fill", width: 0 };
};

/** Board traces: runs that keep off each other, turn by 45° and end in a pad. */
const circuit: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const g = 27, nx = Math.ceil(w / g) + 1, ny = Math.ceil(h / g) + 1;
  const used = new Uint8Array(nx * ny);
  const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < nx && y < ny && !used[y * nx + x];
  const pad = (x: number, y: number) => { path.moveTo(x * g + 8, y * g); path.arc(x * g, y * g, 8, 0, TAU); };
  for (let t = 0; t < nx * ny * 0.5; t++) {
    let x = Math.floor(r() * nx), y = Math.floor(r() * ny), dir = Math.floor(r() * 4) * 2;
    if (!free(x, y)) continue;
    const walk: [number, number][] = [[x, y]];
    const home = dir, len = 4 + Math.floor(r() * 22);
    used[y * nx + x] = 1;
    for (let i = 0; i < len; i++) {
      // A run bends off its line for a few steps, then carries on the way it was going.
      if (r() < 0.2) dir = dir === home ? (home + (r() < 0.5 ? 1 : 7)) % 8 : home;
      let step = DIR[dir];
      // Diagonals may not slip between two neighbours that already touch.
      const open = (s: number[]) => free(x + s[0], y + s[1]) && (!s[0] || !s[1] || (free(x + s[0], y) && free(x, y + s[1])));
      if (!open(step)) { dir = home; step = DIR[dir]; if (!open(step)) break; }
      x += step[0]; y += step[1];
      used[y * nx + x] = 1;
      walk.push([x, y]);
    }
    if (walk.length < 4) continue;
    const at = (i: number) => walk[i];
    const ends = walk.length - 1;
    // Stop short of the pads, so they read as rings.
    const near = (i: number, j: number) => { const [ax, ay] = at(i), [bx, by] = at(j), l = Math.hypot(bx - ax, by - ay); return [ax * g + ((bx - ax) / l) * 8, ay * g + ((by - ay) / l) * 8] as const; };
    path.moveTo(...near(0, 1));
    for (let i = 1; i < ends; i++) path.lineTo(at(i)[0] * g, at(i)[1] * g);
    path.lineTo(...near(ends, ends - 1));
    pad(...at(0));
    pad(...at(ends));
  }
  return { path, mode: "stroke", width: 4.6 };
};

/** Basket weave: strips of cane passing over and under. */
const weave: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const s = Math.min(w, h) / (6 + Math.floor(r() * 5));
  const canes = 2 + Math.floor(r() * 3), gap = s * 0.09;
  const turn = r() < 0.5 ? Math.PI / 4 : 0;
  const reach = Math.hypot(w, h) / 2 + s, n = Math.ceil(reach / s);
  const cs = Math.cos(turn), sn = Math.sin(turn);
  const box = (x: number, y: number, bw: number, bh: number) => {
    const at = (px: number, py: number) => [w / 2 + px * cs - py * sn, h / 2 + px * sn + py * cs] as const;
    path.moveTo(...at(x, y)); path.lineTo(...at(x + bw, y)); path.lineTo(...at(x + bw, y + bh)); path.lineTo(...at(x, y + bh)); path.closePath();
  };
  const cane = (s - gap * canes) / canes;
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const over = (i + j) % 2 === 0;
    for (let k = 0; k < canes; k++) {
      const o = gap / 2 + k * (cane + gap);
      if (over) box(i * s + gap / 2, j * s + o, s - gap, cane);
      else box(i * s + o, j * s + gap / 2, cane, s - gap);
    }
  }
  return { path, mode: "fill", width: 0 };
};

/** Quarter-turns laid at random, which join up into loops and long wandering roads. */
const loops: Make = (w, h, seed) => {
  const r = rng(seed);
  const path = new Path2D();
  const s = Math.min(w, h) / (6 + Math.floor(r() * 4));
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    const flip = r() < 0.5;
    for (const [cx, cy, q] of flip ? [[x, y, 0], [x + s, y + s, 2]] : [[x + s, y, 1], [x, y + s, 3]]) {
      const a = (q * Math.PI) / 2;
      path.moveTo(cx + Math.cos(a) * s / 2, cy + Math.sin(a) * s / 2);
      path.arc(cx, cy, s / 2, a, a + Math.PI / 2);
    }
  }
  return { path, mode: "stroke", width: s * 0.26 };
};

const MAKERS: Record<Exclude<Pattern, "none">, Make> = {
  guilloche, contour, halftone, rays, tiles, waves, terrazzo, stars, circuit, weave, loops,
};
/** Patterns with too much solid colour to run small type across. */
export const BUSY: ReadonlySet<Pattern> = new Set(["halftone", "rays", "tiles", "waves", "terrazzo", "weave", "loops"]);
const cache = new Map<string, PatternArt>();

/** Scattered patterns leave `clear` alone; the rest run straight through it. */
export function patternArt(kind: Pattern, w: number, h: number, seed: number, clear: readonly Clear[] = []): PatternArt | null {
  if (kind === "none") return null;
  if (kind !== "stars" && kind !== "terrazzo") clear = [];
  // Rounded, so a name can grow by a letter without every star moving.
  const rough = clear.map((c) => c.map((v) => Math.round(v / 20) * 20) as unknown as Clear);
  const key = `${kind}:${Math.round(w)}:${Math.round(h)}:${seed}:${rough}`;
  let art = cache.get(key);
  if (!art) {
    art = MAKERS[kind](w, h, seed, rough);
    if (cache.size > 48) cache.delete(cache.keys().next().value!);
    cache.set(key, art);
  }
  return art;
}
