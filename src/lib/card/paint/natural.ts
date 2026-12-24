import { rng } from "../design";
import type { Ctx, Press } from "./press";

/**
 * Wood and stone, drawn as strokes rather than computed pixel by pixel, so they
 * stay crisp at any size and cost a few milliseconds.
 */

/** A smooth wander in [-1, 1], different for every seed. */
function wander(seed: number) {
  const r = rng(seed);
  const w = Array.from({ length: 4 }, (_, i) => ({ f: (0.6 + r() * 0.8) * 1.9 ** i, p: r() * 6.28, a: 0.55 ** i }));
  return (t: number) => w.reduce((v, q) => v + q.a * Math.sin(t * q.f * 6.28 + q.p), 0) / 1.9;
}

/** Growth rings of a flat-sawn board: long nested arches, tight in winter and broad in summer. */
export function paintTimber(p: Press, side: number) {
  const seed = 1201 + side * 37, r = rng(seed);
  const wide = p.w > p.h, L = wide ? p.w : p.h, W = wide ? p.h : p.w;
  const sway = wander(seed + 1), kink = wander(seed + 2);
  // The pith of the tree, a little off centre, with the arches' tips somewhere along the board.
  const heart = W * (0.36 + r() * 0.3), tip = L * (0.2 + r() * 0.16);
  const c = p.color;
  c.save();
  if (wide) { c.translate(0, p.h); c.rotate(-Math.PI / 2); }
  c.lineCap = c.lineJoin = "round";

  let ring = 16;
  while (ring < W * 1.25) {
    const step = 13 + r() * 25;
    const dark = 0.07 + r() * 0.17;
    // Half-width grows with the square root of the distance from the tip, which is what makes an arch.
    const from = tip - (ring * ring) / 330, right: [number, number][] = [], left: [number, number][] = [];
    for (let i = 0; i <= 90; i++) {
      const k = (i / 90) ** 2.2, y = from + (L - from + 60) * k, t = y / L;
      const half = Math.min(Math.sqrt(Math.max(0, (y - from) * 330)) * (0.42 + 0.2 * Math.min(1, ring / W)), ring * 1.02);
      // The two flanks wander apart from each other, but only once they have left the tip.
      const off = Math.min(1, half / 90), drift = sway(t * 0.8 + ring / 900) * 26;
      right.push([heart + drift + half + kink(t * 3 + ring / 260) * 6 * off, y]);
      left.push([heart + drift - half + kink(t * 3.3 - ring / 310 + 5) * 6 * off, y]);
    }
    const path = new Path2D();
    [...left.reverse(), ...right.slice(1)].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    c.strokeStyle = `rgba(96,48,12,${dark * 0.36})`;
    c.lineWidth = step * 0.62;
    c.stroke(path);
    c.strokeStyle = `rgba(84,40,10,${dark})`;
    c.lineWidth = 2.2 + r() * 2.6;
    c.stroke(path);
    ring += step;
  }
  // Pores and rays: thousands of short dark ticks along the grain, in one path per shade.
  for (const [n, a, w] of [[620, 0.2, 1.7], [520, 0.13, 2.8], [260, 0.1, 1.5]] as const) {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * L, len = 12 + r() * 60;
      c.moveTo(x, y);
      c.lineTo(x + sway(y / L) * 2, y + len);
    }
    c.strokeStyle = n === 260 ? `rgba(255,232,196,${a})` : `rgba(58,24,4,${a})`;
    c.lineWidth = w;
    c.stroke();
  }
  // Boards are never one even tone across.
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "rgba(60,26,0,.1)");
  g.addColorStop(0.35 + r() * 0.2, "rgba(255,225,180,.1)");
  g.addColorStop(1, "rgba(60,26,0,.07)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, L);
  c.restore();
}

/** Veined stone: soft clouds, then fault lines that wander, thin out and branch. */
export function paintStone(p: Press, vein: string, pale: boolean, side: number) {
  const r = rng(733 + side * 101), c = p.color, { w, h } = p, big = Math.hypot(w, h);
  c.save();
  for (let i = 0; i < 16; i++) {
    const x = r() * w, y = r() * h, R = big * (0.1 + r() * 0.2);
    const g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `${vein}${pale ? "14" : "07"}`);
    g.addColorStop(1, `${vein}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = vein;
  const run = (x: number, y: number, a: number, len: number, weight: number, depth: number) => {
    const pts: [number, number, number][] = [];
    let turn = 0;
    const step = 9;
    for (let s = 0; s < len; s += step) {
      turn = turn * 0.86 + (r() - 0.5) * 0.36;
      // Stone cracks: now and then the vein changes its mind.
      if (r() < 0.035) a += (r() - 0.5) * 1.1;
      const b = a + turn;
      x += Math.cos(b) * step;
      y += Math.sin(b) * step;
      pts.push([x, y, 0.35 + 0.65 * Math.abs(Math.sin(s / 87 + weight))]);
      if (depth < 2 && r() < 0.02) run(x, y, b + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.6), len * (0.2 + r() * 0.3), weight * 0.5, depth + 1);
    }
    trace(c, pts, weight * 11, 0.07);
    trace(c, pts, weight * 4, 0.13);
    trace(c, pts, weight * 1.25, 0.62);
  };
  // Veins in one slab all lean the same way.
  const lean = 0.95 + r() * 0.35;
  for (let i = 0; i < 8; i++) {
    const t = (i + r() * 0.8) / 8;
    run(w * (t * 1.9 - 0.75), -40, lean + (r() - 0.5) * 0.3, big * 1.15, 1.1 + r() * r() * 4.2, 0);
  }
  c.restore();
}

function trace(c: Ctx, pts: readonly [number, number, number][], width: number, alpha: number) {
  c.globalAlpha = alpha;
  // Three weights, so a vein swells and thins without a stroke per segment.
  for (const [lo, hi, k] of [[0, 0.6, 0.5], [0.6, 0.86, 0.85], [0.86, 1.01, 1.25]] as const) {
    c.lineWidth = Math.max(0.8, width * k);
    c.beginPath();
    let on = false;
    for (const [x, y, v] of pts) {
      if (v >= lo && v < hi) { if (on) c.lineTo(x, y); else c.moveTo(x, y); on = true; } else { if (on) c.lineTo(x, y); on = false; }
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}
