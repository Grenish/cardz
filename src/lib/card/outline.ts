import type { Shape } from "./design";

/** One point on the card's outline, with the direction that faces away from the card. Y points up. */
export type Rim = { x: number; y: number; nx: number; ny: number };

/** Where a ticket tears, measured from the top (or from the left when it lies sideways). */
export const TEAR = 0.7;

/** Corner size in centimetres for the 0–1 setting. */
export const cornerCm = (corner: number) => 0.05 + corner * 0.85;
export const BITE_CM = 0.36;

/**
 * The card's outline, counter-clockwise from the right-hand edge and centred on the
 * origin. `inset` moves it inwards by an exact distance; the points stay paired one to
 * one at any inset, so a bevel or a printed border can be built straight from two of them.
 *
 * `r` is the corner size and `bite` the radius of a ticket's notches, in the same unit as
 * the card's size.
 */
export function outline(w: number, h: number, shape: Shape, r: number, bite: number, inset = 0, seg = 14): Rim[] {
  const out: Rim[] = [];
  const X = w / 2 - inset, Y = h / 2 - inset, e = inset;
  const put = (x: number, y: number, nx: number, ny: number) => out.push({ x, y, nx, ny });

  /** Half-round notches part-way along the two long edges. */
  const notch = (cx: number, cy: number, facing: number) => {
    const R = bite + e, open = Math.acos(Math.min(1, e / R)), n = seg + 4;
    const nx = Math.cos(facing), ny = Math.sin(facing);
    const at = (a: number) => [cx + Math.cos(a) * R, cy + Math.sin(a) * R] as const;
    // From the edge's own normal, round through the inside of the card, and back out.
    const back = facing + Math.PI;
    for (let i = 0; i <= n; i++) {
      const a = back + open - (2 * open * i) / n;
      const [x, y] = at(a);
      if (i === 0) put(x, y, nx, ny);
      put(x, y, -Math.cos(a), -Math.sin(a));
      if (i === n) put(x, y, nx, ny);
    }
  };

  const corners = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const;
  const tall = h >= w;
  for (const [sx, sy, q] of corners) {
    const from = (q * Math.PI) / 2;
    if (shape === "ticket") {
      // The notch comes before the corner that ends its edge.
      if (tall && q === 0) notch(w / 2, h / 2 - h * TEAR, 0);
      if (tall && q === 2) notch(-w / 2, h / 2 - h * TEAR, Math.PI);
      if (!tall && q === 1) notch(-w / 2 + w * TEAR, h / 2, Math.PI / 2);
      if (!tall && q === 3) notch(-w / 2 + w * TEAR, -h / 2, -Math.PI / 2);
    }
    if (shape === "cut") {
      const leg = Math.max(0, r - e * (2 - Math.SQRT2));
      const n0 = [Math.cos(from), Math.sin(from)], n1 = [-n0[1], n0[0]];
      const m = [(n0[0] + n1[0]) / Math.SQRT2, (n0[1] + n1[1]) / Math.SQRT2];
      const a = [sx * X - n1[0] * leg, sy * Y - n1[1] * leg], b = [sx * X - n0[0] * leg, sy * Y - n0[1] * leg];
      put(a[0], a[1], n0[0], n0[1]);
      put(a[0], a[1], m[0], m[1]);
      put(b[0], b[1], m[0], m[1]);
      put(b[0], b[1], n1[0], n1[1]);
    } else if (shape === "scoop") {
      const R = r + e, start = Math.asin(Math.min(1, e / R));
      const n0 = [Math.cos(from), Math.sin(from)], n1 = [-n0[1], n0[0]];
      const cx = (sx * w) / 2, cy = (sy * h) / 2;
      for (let i = 0; i <= seg; i++) {
        // Sweeps clockwise about the missing corner while the outline runs the other way.
        const t = start + ((Math.PI / 2 - 2 * start) * i) / seg;
        const dx = -n1[0] * Math.cos(t) - n0[0] * Math.sin(t), dy = -n1[1] * Math.cos(t) - n0[1] * Math.sin(t);
        const x = cx + dx * R, y = cy + dy * R;
        if (i === 0) put(x, y, n0[0], n0[1]);
        put(x, y, -dx, -dy);
        if (i === seg) put(x, y, n1[0], n1[1]);
      }
    } else {
      const R = Math.max(0, r - e);
      for (let i = 0; i <= seg; i++) {
        const a = from + ((i / seg) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
        put(sx * (X - R) + c * R, sy * (Y - R) + s * R, c, s);
      }
    }
  }
  return out;
}

/** The outline as an SVG path, in a box `w` by `h` with the origin at its top left. `perCm` scales the corners; `behind` is the view of the back. */
export function outlinePath(w: number, h: number, shape: Shape, corner: number, perCm: number, inset = 0, behind = false): string {
  const f = (v: number) => Math.round(v * 100) / 100;
  return `${outline(w, h, shape, cornerCm(corner) * perCm, BITE_CM * perCm, inset)
    .map((p, i) => `${i ? "L" : "M"}${f(w / 2 + (behind ? -p.x : p.x))} ${f(h / 2 - p.y)}`).join("")}Z`;
}
