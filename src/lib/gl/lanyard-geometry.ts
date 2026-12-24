import {
  BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, Sphere, SphereGeometry, TorusGeometry, TubeGeometry,
  Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STRAP_CM, type Hook, type Join, type StrapWidth } from "@/lib/card/design";
import { SLOT } from "./geometry";

/**
 * The lanyard, in centimetres, top to bottom:
 *
 *   two strap strands → join (sewn tab or metal crimp) → D-ring and swivel eye → hook → slot
 *
 * The ring link and the hook each hang from the point above, so they swing the
 * way linked metal does.
 */
/** Bar of the D-ring down to the ball the hook swivels on. */
export const RING = 0.8;
/** That ball down to where the hook's wire sits in the slot. */
export const HOOK = 1.92;
/** Where the wire rests, measured down from the card's top edge. */
export const HOOK_REST = SLOT.fromTop - SLOT.h / 2 + 0.105;
/** The slot up to where the strap ends. */
export const HANG = RING + HOOK;

const STRAP_T = 0.095;
/** How far the join covers the strap. */
const JOIN_H: Record<Join, number> = { stitched: 1.12, crimped: 0.86 };

/* ------------------------------------------------------------------ metal */

const strip = (g: BufferGeometry, m?: Matrix4) => {
  const flat = g.index ? g.toNonIndexed() : g;
  if (m) flat.applyMatrix4(m);
  for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
  return flat;
};
const weld = (parts: BufferGeometry[]) => {
  const g = mergeGeometries(parts.map((p) => strip(p)))!;
  parts.forEach((p) => p.dispose());
  return g;
};
const at = (x: number, y: number, z = 0) => new Matrix4().makeTranslation(x, y, z);

/**
 * A cast limb: a softly squared section swept along a curve that lies flat in
 * the XY plane, swelling and tapering on the way, with domed ends.
 */
function limb(points: [number, number][], radius: (t: number) => number, o: { closed?: boolean; seg?: number; depth?: number; square?: number } = {}) {
  const { closed = false, seg = 72, depth = 1, square = 0.86 } = o;
  const sides = 18;
  const curve = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)), closed, "centripetal");
  type Ring = { p: Vector3; t: Vector3; r: number };
  const rings: Ring[] = [];
  const spin = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** square, Math.sign(s) * Math.abs(s) ** square] as const; };
  const cap = (u: number, dir: 1 | -1) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u), r = radius(u), n = 6;
    const list: Ring[] = [];
    for (let i = 1; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2);
      list.push({ p: p.clone().addScaledVector(t, dir * Math.sin(a) * r * 0.8), t, r: Math.max(1e-4, r * Math.cos(a)) });
    }
    return list;
  };
  if (!closed) rings.push(...cap(0, -1).reverse());
  for (let i = 0; i <= seg - (closed ? 1 : 0); i++) {
    const u = i / seg;
    rings.push({ p: curve.getPointAt(u), t: curve.getTangentAt(u), r: radius(u) });
  }
  if (!closed) rings.push(...cap(1, 1));
  const pos: number[] = [], idx: number[] = [];
  for (const { p, t, r } of rings) {
    for (let k = 0; k < sides; k++) {
      const [c, s] = spin((k / sides) * Math.PI * 2);
      // In-plane normal is the tangent turned a quarter; the other axis is always Z.
      pos.push(p.x - t.y * c * r, p.y + t.x * c * r, s * r * depth);
    }
  }
  const n = rings.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = ((i + 1) % n) * sides + k, d = ((i + 1) % n) * sides + ((k + 1) % sides);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A closed YZ outline drawn out along X, with rounded ends. */
function bar(outline: [number, number][], width: number, bevel = 0.045) {
  const n = outline.length;
  // Wind every outline the same way, so faces always look outward.
  const area = outline.reduce((sum, [y, z], i) => { const [y2, z2] = outline[(i + 1) % n]; return sum + y * z2 - y2 * z; }, 0);
  if (area > 0) outline = [...outline].reverse();
  const mid = outline.reduce(([a, b], [y, z]) => [a + y / n, b + z / n], [0, 0]);
  const xs: [number, number][] = [];
  const k = 5;
  for (let i = 0; i <= k; i++) { const a = (i / k) * (Math.PI / 2); xs.push([-width / 2 + bevel * (1 - Math.sin(a)), bevel * (1 - Math.cos(a))]); }
  for (let i = k; i >= 0; i--) xs.push([-xs[i][0], xs[i][1]]);
  const pos: number[] = [], idx: number[] = [];
  const row = (x: number, inset: number) => {
    for (const [y, z] of outline) {
      const dy = y - mid[0], dz = z - mid[1], l = Math.hypot(dy, dz) || 1;
      pos.push(x, y - (dy / l) * inset, z - (dz / l) * inset);
    }
  };
  for (const [x, inset] of xs) row(x, inset);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  const body = new BufferGeometry();
  body.setAttribute("position", new Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  const ends: number[] = [], endN: number[] = [];
  for (const side of [0, xs.length - 1]) {
    const x = xs[side][0], s = side ? 1 : -1;
    for (let j = 0; j < n; j++) {
      const a = (side * n + j) * 3, b = (side * n + ((j + 1) % n)) * 3;
      const tri = [[x, mid[0], mid[1]], [x, pos[a + 1], pos[a + 2]], [x, pos[b + 1], pos[b + 2]]];
      if (s < 0) tri.reverse();
      for (const v of tri) { ends.push(...v); endN.push(s, 0, 0); }
    }
  }
  const caps = new BufferGeometry();
  caps.setAttribute("position", new Float32BufferAttribute(ends, 3));
  caps.setAttribute("normal", new Float32BufferAttribute(endN, 3));
  return weld([body, caps]);
}

const cache = new Map<string, BufferGeometry>();
const once = (key: string, make: () => BufferGeometry) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};

/** Folded sheet-metal end: two pressed grooves grip the strap, a rolled knuckle holds the ring. */
export const crimpGeometry = (width: StrapWidth) => once(`crimp|${width}`, () => {
  const w = STRAP_CM[width] + 0.18, H = JOIN_H.crimped;
  // One face from the open lip at the top down to where the plate rolls round the ring's bar.
  const face: [number, number][] = [];
  const steps = 72, roll = 0.15;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, y = H + 0.05 - t * (H - 0.06);
    const dip = (c: number, s: number) => Math.exp(-(((t - c) / s) ** 4));
    const lip = 1 - (1 - Math.min(1, t / 0.05)) ** 2;
    // Narrows into the knuckle over the last stretch.
    const neck = smooth((t - 0.8) / 0.2);
    face.push([y, (0.15 + 0.055 * lip - 0.042 * dip(0.3, 0.075) - 0.042 * dip(0.56, 0.075)) * (1 - neck) + roll * 0.94 * neck]);
  }
  const foot = face[face.length - 1];
  const from = Math.atan2(foot[1], foot[0]);
  const round: [number, number][] = [];
  for (let i = 1; i < 28; i++) { const a = from + (i / 28) * (2 * Math.PI - 2 * from); round.push([Math.cos(a) * roll, Math.sin(a) * roll]); }
  const outline = [...face, ...round, ...face.map(([y, z]) => [y, -z] as [number, number]).reverse()];
  return bar(outline, w, 0.05);
});

/** Two flat turns of wire, one behind the other, whose ends step across to lie side by side. */
function coil(y: number, r: number, wire: number) {
  const points: Vector3[] = [], n = 160;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = Math.PI * (0.62 + t * 3.94), step = smooth((t - 0.44) / 0.12) * 2 - 1;
    points.push(new Vector3(Math.cos(a) * r, y + Math.sin(a) * r, step * wire * 0.98));
  }
  const path = new CatmullRomCurve3(points);
  const ends = [0, n].map((i) => new SphereGeometry(wire * 0.98, 16, 10).translate(points[i].x, points[i].y, points[i].z));
  return weld([new TubeGeometry(path, 240, wire, 14), ...ends]);
}

/** D-ring with the swivel's eye through it. Bar at the origin, ball at −RING. */
export const ringGeometry = (width: StrapWidth) => once(`ring|${width}`, () => {
  const a = STRAP_CM[width] / 2 + 0.13;
  const d = limb(
    [[-a * 0.96, 0], [-a * 0.4, 0], [a * 0.4, 0], [a * 0.96, 0], [a * 1.02, -0.09], [a * 0.86, -0.31], [a * 0.5, -0.5], [0, -0.56], [-a * 0.5, -0.5], [-a * 0.86, -0.31], [-a * 1.02, -0.09]],
    () => 0.07, { closed: true, seg: 120, square: 1 });
  const eye = new TorusGeometry(0.15, 0.05, 14, 40).applyMatrix4(new Matrix4().makeRotationY(Math.PI / 2)).applyMatrix4(at(0, -0.59));
  const ball = new SphereGeometry(0.1, 24, 16).applyMatrix4(at(0, -RING));
  return weld([d, eye, ball]);
});

/** Everything below the swivel. Ball at the origin, wire in the slot at −HOOK. */
export const hookGeometry = (kind: Hook) => once(`hook|${kind}`, () => {
  // Turned collar around the ball, with one fine groove.
  const collar = new LatheGeometry(
    ([[0.001, 0.045], [0.1, 0.045], [0.125, 0.03], [0.19, -0.015], [0.205, -0.045], [0.205, -0.115], [0.192, -0.128], [0.192, -0.142], [0.205, -0.155], [0.205, -0.225], [0.19, -0.26], [0.12, -0.31], [0.1, -0.36], [0.001, -0.37]] as const)
      .map(([x, y]) => new Vector2(x, y)).reverse(), 40);
  const parts: BufferGeometry[] = [];
  const pin = (x: number, y: number, r: number, l: number) => new CylinderGeometry(r, r, l, 20).applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2)).applyMatrix4(at(x, y));
  if (kind === "claw") {
    // Spine runs down the left, under the slot and up to a tapering tip.
    const swell = (t: number) => 0.118 + 0.032 * Math.sin(Math.min(1, t * 1.9) * Math.PI) - 0.042 * Math.max(0, t - 0.52) / 0.48;
    parts.push(limb([[0.01, -0.3], [-0.12, -0.46], [-0.36, -0.76], [-0.47, -1.14], [-0.42, -1.54], [-0.2, -1.85], [0.06, -HOOK], [0.3, -1.8], [0.43, -1.54]], swell, { seg: 96, depth: 1.05 }));
    // Shoulder that houses the gate's spring.
    parts.push(limb([[0, -0.3], [0.13, -0.42], [0.22, -0.56]], (t) => 0.125 - 0.02 * t, { seg: 18, depth: 1.05 }));
    parts.push(pin(0.2, -0.54, 0.055, 0.33));
    // Sprung gate, and the thumb lever that pulls it back.
    parts.push(limb([[0.2, -0.52], [0.36, -0.78], [0.455, -1.1], [0.45, -1.44]], (t) => 0.088 - 0.012 * t, { seg: 36, depth: 0.92 }));
    parts.push(limb([[0.33, -0.76], [0.47, -0.7], [0.6, -0.71]], (t) => 0.055 + 0.022 * t, { seg: 16, depth: 1.25 }));
  } else if (kind === "ring") {
    // Split ring: one wire wound twice, sprung shut, hung from a staple under the collar.
    parts.push(limb([[-0.15, -0.3], [-0.17, -0.46], [-0.1, -0.6], [0, -0.63], [0.1, -0.6], [0.17, -0.46], [0.15, -0.3]], () => 0.06, { seg: 40, square: 1 }));
    parts.push(coil(-0.53 - (HOOK - 0.53) / 2, (HOOK - 0.53) / 2, 0.058));
  } else if (kind === "bolt") {
    // Bolt snap: a cast hook closed by a sprung bolt that slides in a barrel.
    const swell = (t: number) => 0.125 + 0.03 * Math.sin(Math.min(1, t * 1.6) * Math.PI) - 0.03 * t;
    parts.push(limb([[-0.02, -0.3], [-0.2, -0.46], [-0.42, -0.78], [-0.5, -1.18], [-0.42, -1.58], [-0.2, -1.84], [0.05, -HOOK], [0.27, -1.82], [0.36, -1.62]], swell, { seg: 96, depth: 1.05 }));
    parts.push(limb([[0, -0.32], [0.18, -0.42], [0.3, -0.56]], () => 0.13, { seg: 18, depth: 1.05 }));
    const turned = (profile: readonly (readonly [number, number])[]) => new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)).reverse(), 32).applyMatrix4(at(0.34, 0));
    parts.push(turned([[0.001, -0.5], [0.1, -0.5], [0.15, -0.54], [0.15, -0.66], [0.135, -0.68], [0.135, -0.7], [0.15, -0.72], [0.15, -1.04], [0.12, -1.08], [0.001, -1.08]]));
    parts.push(turned([[0.001, -1.06], [0.078, -1.06], [0.078, -1.5], [0.05, -1.54], [0.001, -1.55]]));
    // The thumb stud, out through its slot in the barrel.
    parts.push(limb([[0.4, -0.88], [0.54, -0.88], [0.62, -0.88]], (t) => 0.05 + 0.035 * t, { seg: 14, square: 1 }));
  } else {
    // Offset-D carabiner: a drawn wire frame, wider at the top, with a straight gate.
    parts.push(limb([[0.36, -0.52], [0.16, -0.4], [-0.1, -0.4], [-0.36, -0.52], [-0.5, -0.82], [-0.46, -1.24], [-0.34, -1.66], [-0.14, -1.88], [0.06, -HOOK], [0.24, -1.82], [0.34, -1.62]], () => 0.094, { seg: 110, square: 0.95 }));
    parts.push(limb([[0.4, -0.58], [0.47, -0.8], [0.46, -1.16], [0.38, -1.5]], () => 0.07, { seg: 40, square: 1 }));
    parts.push(pin(0.395, -0.57, 0.05, 0.25), pin(0.372, -1.5, 0.045, 0.23));
    parts.push(limb([[0.12, -0.34], [0, -0.32], [-0.12, -0.34]], () => 0.1, { seg: 12 }));
  }
  // Turned out of the card's plane, so the wire passes through the slot from front to back.
  const turn = new Matrix4().makeRotationY(-0.7);
  return weld([collar, ...parts.map((p) => p.applyMatrix4(turn))]);
});

/* ---------------------------------------------------------------- webbing */

/**
 * Section across woven strap, for one face: x from −1 to 1, thickness from the
 * middle, and the direction that part of the surface looks. The selvedge is a
 * slightly fatter cord along each edge.
 */
const SECTION = (() => {
  const pts: [number, number][] = [[-1, 0], [-0.985, 0.4], [-0.95, 0.62], [-0.89, 0.6], [-0.85, 0.5], [-0.45, 0.5], [0, 0.5], [0.45, 0.5], [0.85, 0.5], [0.89, 0.6], [0.95, 0.62], [0.985, 0.4], [1, 0]];
  return pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    // In centimetres for an average strap, so the lean is about right at every width.
    const dx = (b[0] - a[0]) * 0.75, dz = (b[1] - a[1]) * STRAP_T, l = Math.hypot(dx, dz);
    const edge = i === 0 ? -1 : i === pts.length - 1 ? 1 : 0;
    return { x, z, nx: edge || -dz / l, nz: edge ? 0 : dx / l };
  });
})();
const COLS = SECTION.length;

type Loft = { pos: Float32Array; nor: Float32Array };
/** Write one cross-section of ribbon: both faces, `COLS` points each. */
function section(out: Loft, row: number, c: Vector3, side: Vector3, n: Vector3, width: number, cup: number, thick = 1) {
  const { pos, nor } = out;
  let k = row * COLS * 2 * 3;
  for (let f = 1; f >= -1; f -= 2) {
    for (let i = 0; i < COLS; i++) {
      const q = SECTION[i];
      const x = (q.x * width) / 2, z = q.z * STRAP_T * f * thick + cup * (q.x * q.x - 0.33), nx = q.nx - cup * 1.4 * q.x * f, nz = q.nz * f;
      pos[k] = c.x + side.x * x + n.x * z;
      pos[k + 1] = c.y + side.y * x + n.y * z;
      pos[k + 2] = c.z + side.z * x + n.z * z;
      nor[k] = side.x * nx + n.x * nz;
      nor[k + 1] = side.y * nx + n.y * nz;
      nor[k + 2] = side.z * nx + n.z * nz;
      k += 3;
    }
  }
}
function sectionIndex(idx: number[], base: number, rows: number) {
  for (let r = 0; r < rows - 1; r++) for (const f of [0, 1]) for (let i = 0; i < COLS - 1; i++) {
    const a = base + (r * 2 + f) * COLS + i, b = a + 1, c = a + COLS * 2, d = c + 1;
    if (f) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  }
}

/**
 * A loose length of webbing through `points`, turned about its own length by `twist(t)`. UVs run in
 * centimetres of strap at its real width, so printed words read along the points, or against them if `reads` is -1.
 */
export function ribbonGeometry(points: Vector3[], width: number, real: number, twist: (t: number) => number, reads: 1 | -1 = 1, rows = 420): BufferGeometry {
  const curve = new CatmullRomCurve3(points, false, "centripetal"), verts = rows * COLS * 2, k = width / real;
  const loft: Loft = { pos: new Float32Array(verts * 3), nor: new Float32Array(verts * 3) }, uv = new Float32Array(verts * 2), idx: number[] = [];
  const long = curve.getLength(), at = new Vector3(), t = new Vector3(), across = new Vector3(), face = new Vector3(), roll = new Quaternion();
  // Carry the crosswise direction along the curve instead of working it out afresh, so the ribbon never flips over at a bend.
  across.set(0, 1, 0);
  for (let r = 0; r < rows; r++) {
    const u = r / (rows - 1);
    curve.getPointAt(u, at);
    curve.getTangentAt(u, t);
    across.addScaledVector(t, -across.dot(t)).normalize();
    side.copy(across).applyQuaternion(roll.setFromAxisAngle(t, twist(u)));
    face.crossVectors(side, t).normalize();
    section(loft, r, at, side, face, width, 0.05 * k, k);
    for (let i = 0; i < COLS * 2; i++) {
      const x = (SECTION[i % COLS].x + 1) / 2, n = (r * COLS * 2 + i) * 2;
      uv[n] = (reads * u * long) / k;
      uv[n + 1] = i >= COLS === reads > 0 ? x : 1 - x;
    }
  }
  sectionIndex(idx, 0, rows);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(loft.pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(loft.nor, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("aShade", new Float32BufferAttribute(new Float32Array(verts).fill(1), 1));
  g.setIndex(idx);
  return g;
}

/** Where the lanyard's parts meet, and which way the join faces. */
export type Frame = { joint: Vector3; up: Vector3; side: Vector3 };
/** The card as the strap meets it: local axes and half extents. */
export type Sheet = { at: Vector3; right: Vector3; up: Vector3; normal: Vector3; depth: number; wall: number; w: number; h: number };
export const restFrame = (): Frame => ({ joint: new Vector3(), up: new Vector3(0, 1, 0), side: new Vector3(1, 0, 0) });

const SUB = 6;
/** Centimetres of strap before the printed repeat starts, so words aren't cut by the join. */
const LEAD_IN = 1.25;

/**
 * Both strands in one buffer, so the strap is a single draw call. `update`
 * rewrites it in place from the simulated centre lines: a smooth curve through
 * the points, twisting and cupping the way webbing does.
 */
export class StrapGeometry extends BufferGeometry {
  private out: Loft;
  private uv: Float32Array;
  private shade: Float32Array;
  private rows: number;
  private measured = false;
  private line: Float32Array;

  /** `points` per strand, as the simulation keeps them. */
  constructor(private points: number, readonly width: number, private join: Join) {
    super();
    this.rows = (points - 1) * SUB + 1;
    const verts = this.rows * COLS * 2 * 2;
    this.setAttribute("position", new Float32BufferAttribute(new Float32Array(verts * 3), 3));
    this.setAttribute("normal", new Float32BufferAttribute(new Float32Array(verts * 3), 3));
    this.setAttribute("uv", new Float32BufferAttribute(new Float32Array(verts * 2), 2));
    this.setAttribute("aShade", new Float32BufferAttribute(new Float32Array(verts).fill(1), 1));
    this.out = { pos: this.attributes.position.array as Float32Array, nor: this.attributes.normal.array as Float32Array };
    this.uv = this.attributes.uv.array as Float32Array;
    this.shade = this.attributes.aShade.array as Float32Array;
    this.line = new Float32Array(this.rows * 3 * 2);
    const idx: number[] = [];
    sectionIndex(idx, 0, this.rows);
    sectionIndex(idx, this.rows * COLS * 2, this.rows);
    this.setIndex(idx);
    // Always near the camera; skip recomputing bounds every frame.
    this.boundingSphere = new Sphere(new Vector3(0, 12, 0), 60);
  }

  update(strands: readonly [Float32Array, Float32Array], f: Frame, sides?: readonly [Float32Array, Float32Array], card?: Sheet) {
    const { rows, line } = this, H = JOIN_H[this.join];
    for (let s = 0; s < 2; s++) this.trace(strands[s], f, s, H, !!sides);
    for (let s = 0; s < 2; s++) {
      const o = s * rows * 3, turn = (s ? -1 : 1) * 0.62;
      side.copy(f.side);
      t0.copy(f.up);
      let len = 0;
      for (let r = 0; r < rows; r++) {
        const a = o + Math.max(0, r - 1) * 3, b = o + Math.min(rows - 1, r + 1) * 3, k = o + r * 3;
        t.set(line[b] - line[a], line[b + 1] - line[a + 1], line[b + 2] - line[a + 2]).normalize();
        if (r) len += Math.hypot(line[k] - line[k - 3], line[k + 1] - line[k - 2], line[k + 2] - line[k - 1]);
        if (sides) {
          // Only interpolate the material directions. Reproject onto the
          // spline tangent so smoothing the line doesn't shear the print.
          const i = Math.min(this.points - 2, Math.floor(r / SUB));
          const axis = sides[s];
          rolled.fromArray(axis, i * 3).lerp(v0.fromArray(axis, i * 3 + 3), r / SUB - i);
          rolled.addScaledVector(t, -rolled.dot(t));
          if (rolled.lengthSq() < 1e-6) rolled.copy(side).addScaledVector(t, -side.dot(t));
          side.copy(rolled.normalize());
        } else {
          // The wall gallery shares one static, gently turned strip.
          // Carry the last row's direction along the curve. Webbing bends over its flat, not
          // its edge, so wherever the line turns it rolls to put its width along the bend's axis.
          bend.crossVectors(t0, t);
          const sharp = bend.length();
          // The join holds it flat; only past that is it free to turn.
          const loose = smooth((len - H - 0.1) / 1.6);
          if (sharp > 1e-6 && loose > 0) {
            // Either way round would do. Favour the front, so it never flickers between the two.
            const lean = bend.dot(side) / sharp + (bend.z < 0 ? -0.25 : 0.25);
            side.addScaledVector(bend, Math.max(-1, Math.min(1, lean * 4)) * 2.2 * loose);
          }
          side.addScaledVector(t, -side.dot(t)).normalize();
          t0.copy(t);
          // Towards the neck each strand turns to lie round it.
          const q = smooth((len - 2.4) / 15) * turn;
          n.crossVectors(side, t);
          rolled.copy(side).multiplyScalar(Math.cos(q)).addScaledVector(n, Math.sin(q));
        }
        n.crossVectors(rolled, t).normalize();
        // One strand lies on the other where they cross.
        // Inside the join they are pressed flat.
        const thick = 0.8 + 0.2 * smooth((len - H + 0.2) / 0.5);
        const layer = sides ? 1 - smooth(r / SUB - 1) : 1;
        c.set(line[k], line[k + 1], line[k + 2]).addScaledVector(n, (s ? -0.52 : 0.52) * STRAP_T * 1.12 * thick * layer);
        section(this.out, s * rows + r, c, rolled, n, this.width, 0.05 * smooth((len - H) / 3), thick);
        if (card) this.press(s * rows + r, card);
        this.light(s, r, len, H, f);
        if (!this.measured) this.map(s, r, len);
      }
    }
    if (!this.measured) { this.measured = true; this.attributes.uv.needsUpdate = true; }
    this.attributes.position.needsUpdate = true;
    this.attributes.normal.needsUpdate = true;
    this.attributes.aShade.needsUpdate = true;
  }

  /** The spline and raised selvedge can extend beyond the collision
   * samples. Keep that last fraction of a millimetre on the contacted face. */
  private press(row: number, card: Sheet) {
    const { pos } = this.out, { normal: N, right, up, at } = card;
    const start = row * COLS * 6, end = start + COLS * 6;
    if (c.z - this.width < card.wall) {
      for (let k = start + 2; k < end; k += 3) pos[k] = Math.max(card.wall, pos[k]);
    }
    v0.copy(c).sub(at);
    const z = v0.dot(N), sign = z < 0 ? -1 : 1;
    if (Math.abs(z) > this.width || Math.abs(v0.dot(right)) > card.w / 2 + this.width || Math.abs(v0.dot(up)) > card.h / 2 + this.width) return;
    for (let k = start; k < end; k += 3) {
      v0.fromArray(pos, k).sub(at);
      const past = Math.max(Math.abs(v0.dot(right)) - card.w / 2, Math.abs(v0.dot(up)) - card.h / 2);
      const deep = card.depth + 0.02 - sign * v0.dot(N);
      if (deep <= 0 || past > 0.22) continue;
      const by = sign * deep * (1 - smooth(past / 0.22));
      pos[k] += N.x * by; pos[k + 1] += N.y * by; pos[k + 2] = Math.max(card.wall, pos[k + 2] + N.z * by);
    }
  }

  private control(p: Float32Array, f: Frame, s: number, H: number, i: number, v: Vector3) {
    if (i <= 0) return v.copy(f.joint).addScaledVector(f.up, 0.2 + i * 0.6);
    if (H && i === 1) return v.copy(f.joint).addScaledVector(f.up, H + 0.12).addScaledVector(f.side, (s ? 1 : -1) * 0.09 * (H + 0.12));
    const k = Math.min(i, this.points - 1) * 3;
    v.fromArray(p, k);
    if (i >= this.points) {
      v.x += p[k] - p[k - 3]; v.y += p[k + 1] - p[k - 2]; v.z += p[k + 2] - p[k - 1];
    }
    return v;
  }

  /** Smooth centre line for one strand, leaving the join along its own axis. */
  private trace(p: Float32Array, f: Frame, s: number, H: number, simulated: boolean) {
    const { points: count, line, rows } = this, tab = simulated ? 0 : H;
    let o = s * rows * 3;
    for (let i = 0; i < count - 1; i++) {
      this.control(p, f, s, tab, i - 1, v0); this.control(p, f, s, tab, i, v1);
      this.control(p, f, s, tab, i + 1, v2); this.control(p, f, s, tab, i + 2, v3);
      if (simulated && i === 0) {
        // Straight and stacked all the way through the tab or crimp.
        for (let j = 0; j < SUB; j++, o += 3) v0.lerpVectors(v1, v2, j / SUB).toArray(line, o);
      } else {
        for (let j = 0; j < SUB; j++, o += 3) this.spline(j / SUB, o);
      }
    }
    this.control(p, f, s, tab, count - 1, v2);
    line[o] = v2.x; line[o + 1] = v2.y; line[o + 2] = v2.z;
  }

  /** Centripetal Catmull–Rom: no overshoot when points are unevenly spaced. */
  private spline(u: number, o: number) {
    const k0 = Math.sqrt(v0.distanceTo(v1)) || 1e-3, k1 = Math.sqrt(v1.distanceTo(v2)) || 1e-3, k2 = Math.sqrt(v2.distanceTo(v3)) || 1e-3;
    const u2 = u * u, u3 = u2 * u;
    const h1 = 2 * u3 - 3 * u2 + 1, h2 = -2 * u3 + 3 * u2, h3 = u3 - 2 * u2 + u, h4 = u3 - u2;
    for (let a = 0; a < 3; a++) {
      const A = v0.getComponent(a), B = v1.getComponent(a), C = v2.getComponent(a), E = v3.getComponent(a);
      const m1 = k1 * ((B - A) / k0 - (C - A) / (k0 + k1) + (C - B) / k1);
      const m2 = k1 * ((C - B) / k1 - (E - B) / (k1 + k2) + (E - C) / k2);
      this.line[o + a] = B * h1 + C * h2 + m1 * h3 + m2 * h4;
    }
  }

  /** Soft contact shadows: under the strand on top, and where the strap goes into the join. */
  private light(s: number, r: number, len: number, H: number, f: Frame) {
    const { line, rows, shade, out } = this;
    const seam = 0.5 + 0.5 * smooth((len - H + 0.02) / 0.32);
    const base = (s * rows + r) * COLS * 2;
    const over = s === 1 && len < 9;
    for (let i = 0; i < COLS * 2; i++) {
      let v = seam;
      if (over) {
        const k = (base + i) * 3, m = r * 3;
        // Distance across the join from the upper strand's edge, nudged away from the key light.
        const d = (out.pos[k] - line[m]) * f.side.x + (out.pos[k + 1] - line[m + 1]) * f.side.y + (out.pos[k + 2] - line[m + 2]) * f.side.z;
        const gap = d - this.width / 2 - 0.05;
        v *= 0.42 + 0.58 * smooth((gap + 0.02) / (0.2 + len * 0.035));
      }
      shade[base + i] = v;
    }
  }

  /** Lay the print along the strand. Up the left and down the right, so it reads as one loop and never mirrored. */
  private map(s: number, r: number, len: number) {
    const base = (s * this.rows + r) * COLS * 2;
    for (let i = 0; i < COLS * 2; i++) {
      const back = i >= COLS, x = SECTION[i % COLS].x;
      const across = (s ? 1 + x : 1 - x) / 2;
      this.uv[(base + i) * 2] = (s ? -1 : 1) * (len - LEAD_IN);
      this.uv[(base + i) * 2 + 1] = back ? 1 - across : across;
    }
  }
}

/** The strap's own end, folded round the ring and sewn down. U runs down the front, round the fold and up the back. */
export const tabGeometry = (width: StrapWidth) => once(`tab|${width}`, () => {
  const H = JOIN_H.stitched, d = 0.165, w = STRAP_CM[width] + 0.03;
  const path: { y: number; z: number; ny: number; nz: number }[] = [];
  const flat = 10, round = 14;
  for (let i = 0; i < flat; i++) {
    const t = i / flat;
    // Pulled in along the seams, a little fuller between them.
    path.push({ y: H * (1 - t), z: d - 0.012 + 0.02 * Math.sin(t * Math.PI), ny: 0, nz: 1 });
  }
  for (let i = 0; i <= round; i++) { const a = (i / round) * Math.PI; path.push({ y: -Math.sin(a) * (d - 0.012), z: Math.cos(a) * (d - 0.012), ny: -Math.sin(a), nz: Math.cos(a) }); }
  for (let i = 1; i <= flat; i++) path.push({ y: (H * i) / flat, z: -d + 0.012 - 0.02 * Math.sin((i / flat) * Math.PI), ny: 0, nz: -1 });
  const rows = path.length, verts = rows * COLS * 2;
  const loft: Loft = { pos: new Float32Array(verts * 3), nor: new Float32Array(verts * 3) };
  const uv: number[] = [], shade: number[] = [];
  const total = tabLength();
  let len = 0;
  const X = new Vector3(1, 0, 0);
  path.forEach((q, r) => {
    if (r) len += Math.hypot(q.y - path[r - 1].y, q.z - path[r - 1].z);
    c.set(0, q.y, q.z);
    n.set(0, q.ny, q.nz);
    section(loft, r, c, X, n, w, 0);
    for (let i = 0; i < COLS * 2; i++) {
      uv.push(len / total, (SECTION[i % COLS].x + 1) / 2);
      shade.push(q.nz > 0.5 || q.nz < -0.5 ? 1 : 0.72);
    }
  });
  const idx: number[] = [];
  sectionIndex(idx, 0, rows);
  // The path runs downward, so faces come out reversed.
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = a; }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(loft.pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(loft.nor, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("aShade", new Float32BufferAttribute(shade, 1));
  g.setIndex(idx);
  return g;
});
export const TAB_H = JOIN_H.stitched;
export const tabLength = () => JOIN_H.stitched * 2 + Math.PI * 0.153;

const smooth = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const t = new Vector3(), t0 = new Vector3(), n = new Vector3(), side = new Vector3(), rolled = new Vector3(), bend = new Vector3(), c = new Vector3();
const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3();
