import { Vector3 } from "three";

// Centimetres, grams, seconds. Every impulse and every material frame advances
// on this clock, including when the display refreshes faster than the solver.
export const DT = 1 / 960, G = 981, WALL = -2;
export const LAST = 14, SPREAD = 3.6, RISE = 21;
export const LENGTH = (RISE + (SPREAD * SPREAD) / (2 * (RISE - 1.5))) / LAST + 0.0015;
const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();

export class Point {
  p = new Vector3();
  old = new Vector3();
  v = new Vector3();
  constructor(public w: number) {}
  reset() { this.old.copy(this.p); this.v.set(0, 0, 0); }
  advance() { this.old.copy(this.p); this.p.addScaledVector(this.v, DT); }
}

class Link {
  n = new Vector3();
  diag = 0;
  rhs = 0;
  off = 0;
  drag = 0;
  constructor(readonly start: Point, readonly end: Point, readonly length: number) {}
}

/**
 * Three chains meet at the seam. Eliminate the scalar tensions from each
 * outer end towards the seam (tridiagonal), solve just a 3×3 system there,
 * then substitute back out. This transmits a tug all the way up a taut
 * strand in one pass, even for a steel card on very light cloth.
 */
export class Suspension {
  private paths: Link[][];
  private root: Point;
  constructor(left: Point[], right: Point[], metal: Point[], lengths: number[]) {
    this.root = metal[0];
    this.paths = [left, right, metal].map((path, s) =>
      path.slice(1).map((p, i) => new Link(path[i], p, s === 2 ? lengths[i] : LENGTH)));
  }

  // The final point is the slot. Its directional inverse mass includes
  // rotation about the card's centre. Return its impulse to the caller.
  solve(slot: Point, impulse: Vector3, project = false) {
    const root = this.root, m = project ? 1 : 1 / root.w;
    let xx = m, yy = m, zz = m, xy = 0, xz = 0, yz = 0;
    a.set(0, 0, 0);
    for (let s = 0; s < 3; s++) {
      const path = this.paths[s];
      for (let i = path.length - 1; i >= 0; i--) {
        const l = path[i], { start, end, n } = l;
        const len = n.subVectors(end.p, start.p).length();
        n.multiplyScalar(1 / (len || 1));
        const w = project ? (end.w ? 1 : 0) : end.w;
        l.diag = (i ? (project ? 1 : start.w) : 0) + w;
        // Correct only slow drift. Never turn a contact projection into speed.
        l.rhs = project ? len - l.length : n.dot(end.v) - n.dot(start.v);
        if (i + 1 < path.length) {
          const next = path[i + 1];
          l.off = -w * n.dot(next.n);
          l.diag -= l.off * l.off / next.diag;
          l.rhs -= l.off * next.rhs / next.diag;
        }
      }
      const l = path[0], { x, y, z } = l.n, w = 1 / l.diag;
      a.addScaledVector(l.n, w * l.rhs);
      xx += w * x * x; yy += w * y * y; zz += w * z * z;
      xy += w * x * y; xz += w * x * z; yz += w * y * z;
    }
    const u = yy * zz - yz * yz, v = xz * yz - xy * zz, w = xy * yz - xz * yy;
    b.set(u * a.x + v * a.y + w * a.z,
      v * a.x + (xx * zz - xz * xz) * a.y + (xy * xz - xx * yz) * a.z,
      w * a.x + (xy * xz - xx * yz) * a.y + (xx * yy - xy * xy) * a.z
    ).multiplyScalar(1 / (u * xx + v * xy + w * xz));
    (project ? root.p : root.v).add(b);
    for (let s = 0; s < 3; s++) {
      const path = this.paths[s];
      let correction = path[0].n.dot(b);
      for (let i = 0; i < path.length; i++) {
        const { start, end, n, rhs, diag, off } = path[i];
        const tension = (rhs - correction) / diag;
        if (i) (project ? start.p : start.v).addScaledVector(n, tension * (project ? 1 : start.w));
        if (end === slot) impulse.copy(n).multiplyScalar(-tension);
        else (project ? end.p : end.v).addScaledVector(n, -tension * (project ? (end.w ? 1 : 0) : end.w));
        correction = off * tension;
        path[i].drag = Math.max(0, tension) * DT / LENGTH;
      }
      if (!project && s < 2) this.damp(path);
    }
  }

  // Implicit transverse damping proportional to tension. A taut strand
  // carries waves faster than one cell per tick when pulled hard. Integrate
  // this term backwards so those waves decay instead of reflecting forever.
  private damp(path: Link[]) {
    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1], l = path[i], p = l.start;
      const left = p.w * prev.drag, right = p.w * l.drag;
      const scale = 1 / (1 + left + right - (i > 1 ? left * prev.diag : 0));
      p.v.addScaledVector(prev.start.v, left).multiplyScalar(scale);
      l.diag = right * scale;
    }
    for (let i = path.length - 1; i >= 1; i--) {
      const l = path[i];
      l.start.v.addScaledVector(l.end.v, l.diag);
    }
  }
}

// A material direction across the tape, plus angular velocity about its
// tangent. Changing the tangent alone should impart no twist.
export class Director {
  side = new Vector3(1, 0, 0);
  old = new Vector3();
  tangent = new Vector3(0, 1, 0);
  oldTangent = new Vector3();
  normal = new Vector3(0, 0, 1);
  spin = 0;
  torque = 0;

  transport(t: Vector3) {
    const k = 1 + this.tangent.dot(t);
    if (k > 1e-6) this.side.addScaledVector(a.addVectors(t, this.tangent), -this.side.dot(t) / k);
    this.tangent.copy(t);
    this.side.addScaledVector(t, -t.dot(this.side)).normalize();
    this.normal.crossVectors(this.side, t);
  }

  advance(inertia: number) {
    this.old.copy(this.side);
    this.oldTangent.copy(this.tangent);
    this.spin = (this.spin + this.torque * DT / inertia) / (1 + 18 * DT);
    this.torque = 0;
    this.side.addScaledVector(this.normal, this.spin * DT).normalize();
    this.normal.crossVectors(this.side, this.tangent);
  }
}

export class Ribbon {
  readonly points: Point[];
  readonly frames: Director[];
  private sign: number;
  private mass = 0;
  private inertia = 0;
  private edge = 0;
  private twist = 0;
  private neck = new Vector3();

  constructor(joint: Point, seam: Point, sewn: Director, sign: number) {
    this.sign = sign;
    this.points = [joint, seam];
    this.frames = [sewn, sewn];
    for (let i = 2; i <= LAST; i++) {
      this.points.push(new Point(0));
      this.frames.push(new Director());
    }
  }

  size(width: number) {
    // 0.095 cm woven tape, about half solid fibre by volume.
    this.mass = 0.065 * width * LENGTH;
    this.inertia = this.mass * width * width / 12;
    this.edge = 780 * width ** 3;
    this.twist = 230 * width ** 3;
    for (let i = 2; i < LAST; i++) this.points[i].w = 1 / this.mass;
  }

  reset(top: number, lift: number) {
    const { points: p, frames: f, sign } = this;
    // Start a drop with the excess tape in a bow, not compressed springs.
    const rise = RISE - LENGTH - lift;
    const run = Math.sqrt(((LAST - 1) * LENGTH) ** 2 - SPREAD ** 2);
    const angle = lift ? 1.47 : 0;
    this.neck.set(sign * SPREAD, RISE - LENGTH, -0.45).normalize();
    for (let i = 2; i <= LAST; i++) {
      const u = (i - 1) / (LAST - 1);
      const theta = (2 * u - 1) * angle;
      const y = angle ? 0.5 * rise * (1 + Math.sin(theta) / Math.sin(angle)) : rise * u;
      const z = angle ? run * (Math.cos(theta) - Math.cos(angle)) / (2 * angle) : 0;
      const q = p[i], frame = f[i];
      q.p.set(sign * SPREAD * u, top + y - rise, z);
      q.reset();
      frame.tangent.set(0, 1, 0);
      frame.side.set(1, 0, -sign * u * 0.62).normalize();
      frame.spin = frame.torque = 0;
      frame.transport(i === LAST ? this.neck : b.subVectors(q.p, p[i - 1].p).normalize());
      frame.old.copy(frame.side);
    }
  }

  forces() {
    const { points: p, frames: f, mass, edge, twist } = this;
    // Discrete bending energy: squared second difference, with a much
    // higher cost across the web. Vary the same energy with respect to roll.
    for (let i = 1; i <= LAST; i++) {
      const l = p[i - 1], q = p[i], r = p[i + 1], frame = f[i];
      const { side, normal } = frame;
      if (i > 1 && r) {
        q.v.y -= G * DT;
        const vn = q.v.dot(normal);
        q.v.addScaledVector(normal, -0.012 * Math.abs(vn) * vn * DT);
        q.v.multiplyScalar(1 / (1 + DT * (5 + 0.004 * q.v.length())));
        // Internal damping only opposes relative motion.
        b.subVectors(q.v, l.v).multiplyScalar(0.06 / (q.w + l.w));
        l.v.addScaledVector(b, l.w);
        q.v.addScaledVector(b, -q.w);
      }
      c.subVectors(l.p, q.p);
      if (r) c.add(b.subVectors(r.p, q.p));
      else c.addScaledVector(this.neck, LENGTH);
      if (i === 1) c.addScaledVector(side, -this.sign * SPREAD / (LAST - 1));
      const across = c.dot(side);
      frame.torque -= edge * across * c.dot(normal);
      // The weave yields easily over its flat until it folds back on
      // itself. The thicker doubled end is harder to crease.
      const bend = c.lengthSq() / (LENGTH * LENGTH);
      const flat = (i === 1 ? 4200 : 1600) * mass + 2300 * Math.max(0, bend - (i === 1 ? 0.23 : 0.68));
      c.multiplyScalar(flat).addScaledVector(side, edge * across).multiplyScalar(DT);
      l.v.addScaledVector(c, -l.w);
      q.v.addScaledVector(c, 2 * q.w);
      if (r) r.v.addScaledVector(c, -r.w);
      if (i === 1) continue;
      // Compare adjacent directors after parallel transport into one plane.
      const prev = f[i - 1], t = frame.tangent;
      const k = Math.max(1e-5, 1 + prev.tangent.dot(t));
      const sin = prev.side.dot(normal) - prev.side.dot(t) * prev.tangent.dot(normal) / k;
      const torque = twist * sin + 0.55 * (prev.spin - frame.spin);
      frame.torque += torque;
      prev.torque -= torque;
    }
    f[LAST].torque = 0;
  }

  // Energy of the same discrete bends and twists used in forces().
  potential() {
    const { points: p, frames: f, mass, edge, twist } = this;
    let e = 0;
    for (let i = 1; i <= LAST; i++) {
      const q = p[i], r = p[i + 1], frame = f[i];
      c.subVectors(p[i - 1].p, q.p);
      if (r) c.add(b.subVectors(r.p, q.p));
      else c.addScaledVector(this.neck, LENGTH);
      if (i === 1) c.addScaledVector(frame.side, -this.sign * SPREAD / (LAST - 1));
      const length2 = c.lengthSq(), across = c.dot(frame.side);
      const fold = Math.max(0, length2 / (LENGTH * LENGTH) - (i === 1 ? 0.23 : 0.68));
      e += ((i === 1 ? 4200 : 1600) * mass * length2 + edge * across * across) / 2 + 575 * LENGTH * LENGTH * fold * fold;
      if (i === 1) continue;
      if (r) e += mass * G * q.p.y;
      const prev = f[i - 1], t = frame.tangent;
      const cos = prev.side.dot(frame.side) - prev.side.dot(t) * prev.tangent.dot(frame.side) / Math.max(1e-5, 1 + prev.tangent.dot(t));
      e += twist * (1 - cos);
    }
    return e;
  }

  kinetic() {
    let e = 0;
    for (let i = 2; i < LAST; i++) {
      e += this.points[i].v.lengthSq() * this.mass + this.frames[i].spin ** 2 * this.inertia;
    }
    return e / 2;
  }

  advance() {
    const { points, frames } = this;
    for (let i = 2; i < LAST; i++) points[i].advance();
    for (let i = 2; i < LAST; i++) {
      const f = frames[i];
      f.advance(this.inertia);
      d.subVectors(points[i + 1].p, points[i - 1].p);
      if (d.lengthSq() > 1e-8) f.transport(d.normalize());
    }
  }
}
