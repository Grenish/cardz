import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, type Texture } from "three";
import { rng } from "@/lib/card/design";

/**
 * Tiling micro-surface normal maps, computed once at start-up instead of
 * downloaded. Each covers a small patch, so the grain stays sharp however
 * close the camera gets to the card.
 */
export type Grain = "fibre" | "fine" | "peel" | "brushed" | "twill" | "webbing" | "pebble" | "timber" | "flake";

const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** Periodic value noise. */
function noise(n: number, cx: number, cy: number, seed: number): Float32Array {
  const r = rng(seed);
  const grid = Float32Array.from({ length: cx * cy }, () => r());
  const out = new Float32Array(n * n);
  const s = (t: number) => t * t * (3 - 2 * t);
  // Which two columns each pixel lies between is the same on every row.
  const left = new Uint16Array(n), right = new Uint16Array(n), part = new Float64Array(n), line = new Float64Array(cx);
  for (let x = 0; x < n; x++) {
    const gx = (x / n) * cx, x0 = Math.floor(gx);
    left[x] = x0 % cx; right[x] = (x0 + 1) % cx; part[x] = s(gx - x0);
  }
  for (let y = 0; y < n; y++) {
    const gy = (y / n) * cy, y0 = Math.floor(gy), fy = s(gy - y0), up = (y0 % cy) * cx, down = ((y0 + 1) % cy) * cx, row = y * n;
    for (let i = 0; i < cx; i++) line[i] = grid[up + i] + (grid[down + i] - grid[up + i]) * fy;
    for (let x = 0; x < n; x++) { const a = line[left[x]]; out[row + x] = a + (line[right[x]] - a) * part[x]; }
  }
  return out;
}

const add = (a: Float32Array, b: Float32Array, k: number) => { for (let i = 0; i < a.length; i++) a[i] += b[i] * k; return a; };

/** Distance from every pixel to its nearest and second-nearest scattered point, on a tile that wraps. */
function cells(n: number, across: number, seed: number, jitter = 0.9) {
  const r = rng(seed);
  const px = new Float32Array(across * across), py = new Float32Array(across * across);
  for (let i = 0; i < px.length; i++) {
    px[i] = (i % across) + 0.5 + (r() - 0.5) * jitter;
    py[i] = Math.floor(i / across) + 0.5 + (r() - 0.5) * jitter;
  }
  const near = new Float32Array(n * n), next = new Float32Array(n * n), id = new Uint16Array(n * n);
  // Cell by cell: only the nine points round a cell can be nearest to the pixels inside it.
  const qx = new Float64Array(9), qy = new Float64Array(9), qk = new Uint16Array(9);
  const first = (c: number) => Math.ceil((c * n) / across);
  for (let cy = 0; cy < across; cy++) for (let cx = 0; cx < across; cx++) {
    let c = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++, c++) {
      const wx = wrap(cx + i, across), wy = wrap(cy + j, across);
      qk[c] = wy * across + wx;
      // Unwrap the neighbour to this side of the seam.
      qx[c] = px[qk[c]] + (cx + i - wx);
      qy[c] = py[qk[c]] + (cy + j - wy);
    }
    for (let y = first(cy); y < first(cy + 1); y++) {
      const gy = (y / n) * across;
      for (let x = first(cx); x < first(cx + 1); x++) {
        const gx = (x / n) * across;
        let a = 81, b = 81, who = 0;
        for (let k = 0; k < 9; k++) {
          const dx = qx[k] - gx, dy = qy[k] - gy, d = dx * dx + dy * dy;
          if (d < a) { b = a; a = d; who = qk[k]; } else if (d < b) b = d;
        }
        const at = y * n + x;
        near[at] = Math.sqrt(a); next[at] = Math.sqrt(b); id[at] = who;
      }
    }
  }
  return { near, next, id };
}

const heights: Record<Grain, (n: number) => Float32Array> = {
  fibre(n) {
    const h = add(add(noise(n, 9, 9, 3), noise(n, 28, 28, 5), 0.6), noise(n, 90, 90, 7), 0.35);
    const r = rng(11);
    // Pressed cotton: short curved fibres lying over each other.
    for (let f = 0; f < 900; f++) {
      let x = r() * n, y = r() * n, a = r() * 7;
      const bend = (r() - 0.5) * 0.12, len = 14 + r() * 34, up = 0.1 + r() * 0.24;
      for (let i = 0; i < len; i++) {
        x += Math.cos(a); y += Math.sin(a); a += bend;
        h[wrap(Math.round(y), n) * n + wrap(Math.round(x), n)] += up * Math.sin((i / len) * Math.PI);
      }
    }
    return h;
  },
  fine: (n) => add(noise(n, 120, 120, 21), noise(n, 50, 50, 23), 0.5),
  peel: (n) => add(noise(n, 14, 14, 31), noise(n, 30, 30, 33), 0.3),
  brushed: (n) => add(add(noise(n, 5, n, 41), noise(n, 3, n / 2, 43), 0.9), noise(n, 2, 44, 45), 0.8),
  twill(n) {
    const h = new Float32Array(n * n);
    const c = n / 8;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = Math.floor(x / c), j = Math.floor(y / c);
        const over = wrap(i + j, 4) < 2;
        const u = (over ? x : y) / c % 1;
        // Rounded tow, plus the individual filaments running along it.
        h[y * n + x] = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)) * 7 + Math.sin(u * Math.PI * 14) * 0.18;
      }
    }
    return h;
  },
  /** Tumbled hide: soft pebbles with creases between them, and finer wrinkles on top. */
  pebble(n) {
    const big = cells(n, 22, 71), fine = cells(n, 58, 73);
    const h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) {
      const crease = Math.min(1, (big.next[i] - big.near[i]) * 2.6), wrinkle = Math.min(1, (fine.next[i] - fine.near[i]) * 2.4);
      h[i] = Math.sqrt(crease) * 5 + (1 - big.near[i]) * 1.6 + Math.sqrt(wrinkle) * 0.7;
    }
    return add(h, noise(n, 7, 7, 75), 1.4);
  },
  /** Planed timber: open pores and streaks running up the board. */
  timber(n) {
    const h = add(add(noise(n, n / 2, 6, 81), noise(n, n / 5, 3, 83), 0.8), noise(n, 40, 2, 85), 0.8);
    const r = rng(87);
    for (let i = 0; i < 1500; i++) {
      const x = Math.floor(r() * n), y = r() * n, len = 8 + r() * 46, deep = 0.5 + r() * 1.1;
      for (let k = 0; k < len; k++) h[wrap(Math.round(y + k), n) * n + x] -= deep * Math.sin((k / len) * Math.PI);
    }
    return h;
  },
  /** Loose glitter. Each flake is a little flat mirror lying at its own angle. */
  flake(n) {
    const { id } = cells(n, 44, 91, 1);
    const r = rng(93);
    const lean = Float32Array.from({ length: 44 * 44 * 2 }, () => (r() + r() - 1) * 1.15);
    const h = new Float32Array(n * n);
    // Stored as planes, so the slope inside a flake is constant.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = id[y * n + x];
      h[y * n + x] = wrap(x * lean[k * 2] + y * lean[k * 2 + 1], 512) - 256;
    }
    return h;
  },
  /** Flat polyester webbing: long warp threads that dive under every fourth pick. X runs along the strap. */
  webbing(n) {
    const h = new Float32Array(n * n);
    const c = n / 16, r = rng(61);
    const fat = Array.from({ length: 16 }, () => 0.9 + r() * 0.2);
    for (let y = 0; y < n; y++) {
      const t = Math.floor(y / c), across = (y / c) % 1;
      const round = Math.sqrt(Math.max(0, 1 - (across * 2 - 1) ** 2));
      for (let x = 0; x < n; x++) {
        const along = wrap(x / c - t, 4) / 4;
        const float = Math.min(1, Math.sin(Math.min(1, along / 0.8) * Math.PI) * 2.4);
        // Two-ply yarn: a fine twist across each thread.
        const ply = Math.sin((x / c + across * 1.3) * Math.PI * 4) * 0.05;
        const warp = round * float * fat[t] + ply * float;
        const weft = 0.34 * Math.sin(((x / c) % 1) * Math.PI);
        h[y * n + x] = Math.max(warp, weft) * 5;
      }
    }
    return h;
  },
};

const SPEC: Record<Grain, { n: number; k: number }> = {
  fibre: { n: 512, k: 1.5 }, fine: { n: 256, k: 0.7 }, peel: { n: 256, k: 2.4 },
  brushed: { n: 512, k: 0.55 }, twill: { n: 256, k: 0.42 }, webbing: { n: 256, k: 0.34 },
  pebble: { n: 512, k: 0.62 }, timber: { n: 512, k: 0.2 }, flake: { n: 512, k: 0.42 },
};

const cache = new Map<Grain, DataTexture>();

export function grainTexture(kind: Grain): DataTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const { n, k } = SPEC[kind];
  const h = heights[kind](n);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < h.length; i++) { const v = h[i]; if (v < low) low = v; if (v > high) high = v; }
  const px = new Uint8Array(n * n * 4);
  const flake = kind === "flake", tall = 255 / (high - low);
  for (let y = 0; y < n; y++) {
    const row = y * n, up = (y ? y - 1 : n - 1) * n, down = (y < n - 1 ? y + 1 : 0) * n;
    for (let x = 0; x < n; x++) {
      let dx = (h[row + (x ? x - 1 : n - 1)] - h[row + (x < n - 1 ? x + 1 : 0)]) * k;
      let dy = (h[up + x] - h[down + x]) * k;
      let sq = dx * dx + dy * dy;
      // Where one flake ends and the next begins there is a step, not a slope.
      if (flake && sq > 4) dx = dy = sq = 0;
      const l = 1 / Math.sqrt(sq + 1);
      const i = (row + x) * 4;
      px[i] = (dx * l * 0.5 + 0.5) * 255;
      px[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      px[i + 2] = (l * 0.5 + 0.5) * 255;
      // Height rides along, for cloth to darken between its threads.
      px[i + 3] = (h[row + x] - low) * tall;
    }
  }
  const t = new DataTexture(px, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  cache.set(kind, t);
  return t;
}

/** Same pixels, own repeat. Clones share one GPU upload. */
export function grainAt(kind: Grain, rx: number, ry: number): Texture {
  const t = grainTexture(kind).clone();
  t.repeat.set(rx, ry);
  return t;
}
