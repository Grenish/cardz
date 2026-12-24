import { Quaternion, Vector3, type Ray } from "three";
import type { Finish } from "@/lib/card/design";
import { HANG, HOOK, HOOK_REST, restFrame, RING } from "./lanyard-geometry";
import { Director, DT, G, LAST, LENGTH, Point, Ribbon, RISE, SPREAD, Suspension, WALL } from "./physics";

export type SimMode = "hang" | "float";
const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), FRONT = new Vector3(0, 0, 1);
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), F = new Vector3();
const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), R = new Vector3(), T = new Vector3();
const dq = new Quaternion(), qi = new Quaternion(), goal = new Quaternion();
const density: Partial<Record<string, number>> = {
  cotton: 0.95, soft: 1.35, gloss: 1.35, steel: 7.8, holo: 1.35, acrylic: 1.18, carbon: 1.55,
  leather: 0.95, wood: 0.7, marble: 2.7, mirror: 7.8, glitter: 1.35,
};
const PINCH = 46000, GRIP = 12500;
const BAR = 150000, STOP = 680000, CONE = 0.89, HINGE = 72000, SWIVEL = 270000;
const com = new Vector3(), arm = new Vector3();
const buffers = (): [Float32Array, Float32Array] =>
  [new Float32Array((LAST + 1) * 3), new Float32Array((LAST + 1) * 3)];

export class CardSim {
  readonly pos = new Vector3();
  readonly quat = new Quaternion();
  private vel = new Vector3();
  private ang = new Vector3();
  private inertia = new Vector3();
  private momentum = new Vector3();
  private posPrev = new Vector3();
  private quatPrev = new Quaternion();
  private mass = 6;
  private offset = 0;
  private width = 1.5;
  private thickness = 0.1;
  private finish: Finish = "soft";

  // Lump each rigid link's mass at its ends. The hook's lower half rides
  // with the slot. The seam and D-ring bar are shared by both strands.
  private seam = new Point(1 / 0.8);
  private joint = new Point(1 / 3);
  private ball = new Point(1 / 6);
  private slot = new Point(0);
  private sewn = new Director();
  private tapes = [new Ribbon(this.joint, this.seam, this.sewn, -1), new Ribbon(this.joint, this.seam, this.sewn, 1)];
  private suspension = new Suspension(this.tapes[0].points.slice(1), this.tapes[1].points.slice(1),
    [this.seam, this.joint, this.ball, this.slot], [LENGTH, RING, HOOK]);
  readonly rows = LAST + 1;
  readonly segLength = LENGTH;
  readonly strands = buffers();
  readonly swivel = this.ball.p;
  readonly shown = {
    pos: new Vector3(), quat: new Quaternion(), slot: new Vector3(), ball: new Vector3(), frame: restFrame(),
    strands: buffers(), sides: buffers(),
  };

  private owed = 0;
  private quiet = 0;
  get aligned() {
    return this.flat && !this.pos.lengthSq() && this.yaw === this.targetYaw &&
      this.quat.equals(goal.setFromAxisAngle(UP, this.targetYaw));
  }
  private energy = Infinity;
  private unloaded = 0;
  private sleeping = false;
  yaw = 0;
  targetYaw = 0;
  flat = false;
  private lean = new Vector3();
  private grab: { local: Vector3; to: Vector3 } | null = null;
  private pinch: { point: Point; off: Vector3; to: Vector3 } | null = null;

  constructor(public mode: SimMode, public w: number, public h: number) {
    this.setSize(w, h);
    this.rest();
  }

  setSize(w: number, h: number, finish = this.finish, thickness = this.thickness, width = this.width) {
    this.w = w; this.h = h; this.finish = finish; this.thickness = thickness; this.width = width;
    const card = w * h * thickness * (density[finish] ?? 1.35);
    // Two 6 g links. Three grams of the hook move with the card at
    // its slot. Integrate about the combined centre of mass, using the
    // parallel-axis theorem for the extra pitch and roll inertia.
    const end = this.mode === "hang" ? 3 : 0, slot = h / 2 - HOOK_REST;
    this.mass = card + end;
    this.offset = end * slot / this.mass;
    const d = thickness * thickness;
    this.inertia.set(h * h + d, w * w + d, w * w + h * h).multiplyScalar(card / 12);
    this.inertia.x += card * this.offset * slot;
    this.inertia.z += card * this.offset * slot;
    this.tapes[0].size(width);
    this.tapes[1].size(width);
    this.wake();
  }

  rest() { this.reset(0); }
  dropIn() { this.reset(this.mode === "hang" ? 7 : -1.4); }
  private reset(lift: number) {
    this.unloaded = 0;
    this.setSize(this.w, this.h);
    this.pos.set(0, lift, 0);
    this.vel.set(0, 0, 0);
    this.ang.set(0, 0, 0);
    if (lift > 0) { this.vel.set(22, 0, 8); this.ang.set(0, 5, 1); }
    if (lift < 0) this.ang.set(0.6, 5, 0);
    this.yaw = this.targetYaw;
    this.quat.setFromAxisAngle(UP, this.yaw);
    const y = this.h / 2 - HOOK_REST + HANG;
    this.joint.p.set(0, y + lift, 0);
    this.ball.p.set(0, y + lift - RING, 0);
    this.seam.p.set(0, y + lift + LENGTH, 0);
    this.joint.reset(); this.seam.reset(); this.ball.reset();
    const f = this.sewn;
    f.old.copy(RIGHT); f.side.copy(RIGHT); f.normal.copy(FRONT); f.tangent.copy(UP);
    f.torque = f.spin = 0;
    for (const tape of this.tapes) tape.reset(y + RISE, Math.max(0, lift));
    this.posPrev.copy(this.pos);
    this.quatPrev.copy(this.quat);
    this.owed = 0;
    this.wake();
    this.blend(1);
  }

  private blend(t: number) {
    const v = this.shown, f = v.frame;
    v.pos.lerpVectors(this.posPrev, this.pos, t);
    v.quat.slerpQuaternions(this.quatPrev, this.quat, t);
    // Slerping two supported poses can put a corner a hair inside the wall.
    X.copy(RIGHT).applyQuaternion(v.quat);
    Y.copy(UP).applyQuaternion(v.quat);
    Z.copy(FRONT).applyQuaternion(v.quat);
    v.pos.z = Math.max(v.pos.z, this.clearance());
    v.slot.set(0, this.h / 2 - HOOK_REST, 0).applyQuaternion(v.quat).add(v.pos);
    if (this.mode !== "hang") return;
    v.ball.lerpVectors(this.ball.old, this.ball.p, t).sub(v.slot).setLength(HOOK).add(v.slot);
    f.joint.lerpVectors(this.joint.old, this.joint.p, t).sub(v.ball).setLength(RING).add(v.ball);
    f.up.lerpVectors(this.seam.old, this.seam.p, t).sub(f.joint).normalize();
    f.side.lerpVectors(this.sewn.old, this.sewn.side, t);
    f.side.addScaledVector(f.up, -f.side.dot(f.up)).normalize();
    for (let s = 0; s < 2; s++) {
      const { points, frames } = this.tapes[s];
      for (let i = 0; i <= LAST; i++) {
        const p = points[i], q = frames[i];
        p.p.toArray(this.strands[s], 3 * i);
        A.lerpVectors(p.old, p.p, t).toArray(v.strands[s], 3 * i);
        A.lerpVectors(q.old, q.side, t).normalize().toArray(v.sides[s], 3 * i);
      }
      f.joint.toArray(v.strands[s]);
    }
  }

  /** A capture must not change the next tick, even halfway through a drag. */
  save() {
    const { owed, quiet, energy, unloaded, sleeping, yaw, targetYaw } = this;
    const vectors = [this.pos, this.posPrev, this.vel, this.ang, this.ball.p, this.ball.old, this.ball.v];
    const rolls: [Director, number, number][] = [];
    for (const { points, frames } of this.tapes) {
      for (const p of points) vectors.push(p.p, p.old, p.v);
      for (const f of frames) {
        vectors.push(f.side, f.old, f.normal, f.tangent);
        rolls.push([f, f.spin, f.torque]);
      }
    }
    const copy = vectors.map(v => v.clone()), q = this.quat.clone(), prev = this.quatPrev.clone();
    return () => {
      Object.assign(this, { owed, quiet, energy, unloaded, sleeping, yaw, targetYaw });
      vectors.forEach((v, i) => v.copy(copy[i]));
      for (const [f, spin, torque] of rolls) { f.spin = spin; f.torque = torque; }
      this.quat.copy(q); this.quatPrev.copy(prev);
      this.blend(sleeping ? 1 : owed / DT);
    };
  }

  wake() { this.quiet = 0; this.energy = Infinity; this.sleeping = false; }
  flip(dir: 1 | -1 = 1) { this.targetYaw += Math.PI * dir; this.wake(); }
  face(back: boolean) { if (this.showingBack !== back) this.flip(); }
  get showingBack() { return Math.abs(Math.round(this.targetYaw / Math.PI)) % 2 === 1; }
  nudge(x: number, y: number) { this.ang.y += x; this.ang.x += y; this.wake(); }
  leanTo(x: number, y: number) {
    if (Math.abs(this.lean.x - x) + Math.abs(this.lean.y - y) < 0.004) return;
    this.lean.set(x, y, 0);
    this.wake();
  }
  grabAt(world: Vector3) {
    const local = world.clone().sub(this.shown.pos).applyQuaternion(qi.copy(this.shown.quat).invert());
    this.grab = { local, to: world.clone() };
    this.pinch = null;
    this.wake();
  }
  strapAt(ray: Ray, reach: number): { strand: number; i: number; point: Vector3 } | null {
    if (this.mode !== "hang") return null;
    let best = reach * reach, hit: { strand: number; i: number; point: Vector3 } | null = null;
    for (let s = 0; s < 2; s++) {
      const p = this.shown.strands[s];
      for (let i = s ? 0 : -1; i < LAST; i++) {
        if (i < 0) A.copy(this.shown.slot);
        else A.fromArray(p, i * 3);
        B.fromArray(p, i * 3 + 3);
        const d = ray.distanceSqToSegment(A, B, undefined, C);
        if (d < best) { best = d; hit = { strand: s, i: Math.max(0, i), point: C.clone() }; }
      }
    }
    return hit;
  }
  pinchAt(at: { strand: number; i: number; point: Vector3 }) {
    const point = this.tapes[at.strand].points[at.i];
    this.grab = null;
    this.pinch = { point, off: point.p.clone().sub(at.point), to: point.p.clone() };
    this.wake();
  }
  dragTo(world: Vector3) {
    const hold = this.pinch ?? this.grab;
    if (!hold) return;
    A.copy(world);
    if (this.pinch) A.add(this.pinch.off);
    if (hold.to.distanceToSquared(A) < 1e-12) return;
    hold.to.copy(A);
    this.wake();
  }
  release() {
    // Removing the support changes the constraint set. Let its old contact
    // impulses clear before testing for a static equilibrium again.
    this.grab = this.pinch = null;
    this.unloaded = 1 / 60;
    this.wake();
  }
  get held() { return !!(this.grab || this.pinch); }

  step(dt: number): boolean {
    if (this.sleeping) return false;
    if (!(dt > 0)) return true;
    this.owed += Math.min(dt, 0.06);
    while (this.owed + 1e-12 >= DT) {
      this.owed -= DT;
      if (this.owed < 1e-12) this.owed = 0;
      this.tick();
      if (this.quiet > 0.15) {
        this.sleeping = true;
        this.vel.set(0, 0, 0); this.ang.set(0, 0, 0);
        this.ball.reset();
        for (const tape of this.tapes) for (let i = 0; i < LAST; i++) {
          tape.points[i].reset();
          tape.frames[i].spin = 0;
        }
        this.owed = 0;
        break;
      }
    }
    this.blend(this.sleeping ? 1 : this.owed / DT);
    return !this.sleeping;
  }

  // Angular momentum in world space is conserved between impulses. Rotating
  // the inertia tensor back under it accounts for gyroscopic precession.
  private inverse(v: Vector3) {
    return v.applyQuaternion(qi.copy(this.quat).invert()).divide(this.inertia).applyQuaternion(this.quat);
  }
  private impulse(r: Vector3, j: Vector3) {
    this.vel.addScaledVector(j, 1 / this.mass);
    this.momentum.add(T.crossVectors(arm.subVectors(r, com), j));
    this.inverse(this.ang.copy(this.momentum));
  }
  private at(r: Vector3, out: Vector3) { return out.crossVectors(this.ang, arm.subVectors(r, com)).add(this.vel); }
  private weight(r: Vector3, n: Vector3) {
    T.crossVectors(arm.subVectors(r, com), n);
    return 1 / this.mass + T.dot(this.inverse(F.copy(T)));
  }
  private turn() {
    const v = this.ang;
    dq.set(v.x * DT / 2, v.y * DT / 2, v.z * DT / 2, 1).normalize();
    this.quat.premultiply(dq);
    this.inverse(v.copy(this.momentum));
  }
  private drive() {
    const { vel, ang, pos, quat, mass, inertia, momentum, grab } = this;
    const hang = this.mode === "hang";
    // Walk the target through a flip so its direction is defined even at π.
    const err = this.targetYaw - this.yaw;
    this.yaw += Math.sign(err) * Math.min(Math.abs(err), DT * 12);
    goal.setFromAxisAngle(UP, this.yaw);
    if (this.flat) {
      pos.multiplyScalar(1 - 15 * DT);
      quat.slerp(goal, 18 * DT);
      if (pos.lengthSq() < 1e-9) pos.set(0, 0, 0);
      if (Math.abs(goal.dot(quat)) > 1 - 1e-10) quat.copy(goal);
      vel.set(0, 0, 0); ang.set(0, 0, 0);
      return;
    }
    if (hang) vel.y -= G * DT;
    else vel.addScaledVector(pos, -54 * DT);
    vel.multiplyScalar(1 / (1 + DT * ((hang ? 4.2 : 7) + 0.02 * vel.length())));
    momentum.copy(ang).applyQuaternion(qi.copy(quat).invert()).multiply(inertia).applyQuaternion(quat);
    momentum.multiplyScalar(1 / (1 + DT * ((grab ? 15 : 7) + 0.12 * ang.length())));
    // Gradient of a quaternion attitude potential. No horizontal projection
    // of the normal, and no turn counter feeding a torque back into a tumble.
    goal.premultiply(dq.setFromAxisAngle(UP, this.lean.x));
    goal.premultiply(dq.setFromAxisAngle(RIGHT, this.lean.y));
    dq.copy(goal).multiply(qi);
    const k = (grab ? 200 : 470) * mass;
    momentum.addScaledVector(A.set(dq.x, dq.y, dq.z), (dq.w < 0 ? -2 : 2) * k * DT);
    this.inverse(ang.copy(momentum));
    if (grab) {
      // A force on the actual bit of card between the fingers. Damping sees
      // its full velocity, including rotation, in all three directions.
      R.copy(grab.local).applyQuaternion(quat);
      A.subVectors(grab.to, pos).sub(R).clampLength(0, Math.min(0.33, 4.2 / mass)).multiplyScalar(GRIP);
      A.addScaledVector(this.at(R, B), -93).multiplyScalar(mass * DT);
      this.impulse(R, A);
    }
  }

  private tick() {
    this.posPrev.copy(this.pos); this.quatPrev.copy(this.quat);
    com.set(0, this.offset, 0).applyQuaternion(this.quat);
    this.drive();
    const hang = this.mode === "hang";
    if (this.flat) {
      // A square-on flip must clear the wall. Lift the slot by the rise
      // of the pendulum arc as it comes forward, keeping both tapes in reach.
      this.axes();
      this.pos.z = Math.max(this.pos.z, this.clearance());
      if (hang) {
        const offset = this.h / 2 - HOOK_REST;
        A.copy(this.pos).addScaledVector(Y, offset);
        const run = Math.abs(A.x) + SPREAD;
        const rise = RISE + HANG;
        const dy = Math.sqrt(Math.max(0, rise * rise + SPREAD * SPREAD - run * run - A.z * A.z));
        this.pos.y = Math.max(this.pos.y, offset * (1 - Y.y) + rise - dy);
      }
    }
    if (hang) this.load();
    if (!this.flat) {
      this.wall();
      this.pos.add(com).addScaledVector(this.vel, DT);
      this.turn();
      this.pos.sub(com.set(0, this.offset, 0).applyQuaternion(this.quat));
    }
    this.axes();
    const z = this.clearance();
    this.pos.z = Math.max(this.pos.z, z);
    let slow = this.targetYaw === this.yaw;
    if (this.flat) slow = slow && !this.pos.lengthSq() && this.quat.equals(goal);
    if (hang) {
      const { joint, seam, ball, sewn, tapes } = this;
      joint.advance(); seam.advance(); ball.advance();
      sewn.advance(0.65 * this.width ** 2);
      sewn.transport(A.subVectors(seam.p, joint.p).normalize());
      tapes[0].advance(); tapes[1].advance();
      this.contacts();
      R.set(0, this.h / 2 - HOOK_REST, 0).applyQuaternion(this.quat);
      this.slot.p.addVectors(this.pos, R);
      this.slot.w = this.flat ? 0 : 1 / this.mass;
      this.suspension.solve(this.slot, C, true);
      if (!this.flat) this.pos.add(C);
      if (slow) {
        slow = ball.p.distanceToSquared(ball.old) < 0.1 * DT * DT && Math.abs(sewn.spin) < 0.04;
        for (let s = 0; s < 2 && slow; s++) {
          const { points, frames } = tapes[s];
          for (let i = 0; i < LAST; i++) {
            if (points[i].p.distanceToSquared(points[i].old) > 0.16 * DT * DT || Math.abs(frames[i].spin) > 0.06) { slow = false; break; }
          }
        }
      }
    }
    if (!this.flat) {
      this.pos.z = Math.max(this.pos.z, z);
      slow = slow && this.pos.distanceToSquared(this.posPrev) < 0.025 * DT * DT && this.ang.lengthSq() < 0.0006;
    }
    if (this.unloaded > 0) this.unloaded -= DT;
    if (this.unloaded <= 0 && this.yaw === this.targetYaw && (!this.flat || this.aligned)) {
      if (!this.dissipate()) slow = true;
    } else this.energy = Infinity;
    this.quiet = slow ? this.quiet + DT : 0;
  }

  // Splitting contact from the length solve can do work, particularly
  // when a grab pulls against a taut strand. Only allow kinetic energy
  // paid for by a fall in potential. Moving a boundary starts a new budget.
  private dissipate() {
    const { mass, pos, quat, grab, pinch, joint, ball, seam, tapes, sewn } = this;
    let kinetic = this.flat ? 0 : (mass * this.vel.lengthSq() + this.ang.dot(this.momentum)) / 2;
    let potential = 4 * (grab ? 200 : 470) * mass * (1 - Math.abs(quat.dot(goal)));
    if (grab) {
      const distance = A.copy(grab.local).applyQuaternion(quat).add(pos).distanceTo(grab.to);
      const reach = Math.min(distance, 0.33, 4.2 / mass);
      potential += mass * GRIP * reach * (distance - reach / 2);
    }
    if (pinch) {
      const distance = pinch.point.p.distanceTo(pinch.to), reach = Math.min(distance, 0.85);
      potential += PINCH * reach * (distance - reach / 2);
    }
    if (this.mode === "float") potential += mass * 27 * pos.lengthSq();
    else {
      kinetic += tapes[0].kinetic() + tapes[1].kinetic() + (joint.v.lengthSq() / joint.w + ball.v.lengthSq() / ball.w +
        seam.v.lengthSq() / seam.w + 0.65 * this.width ** 2 * sewn.spin ** 2) / 2;
      potential += tapes[0].potential() + tapes[1].potential() +
        G * (mass * (pos.y + com.y) + joint.p.y / joint.w + ball.p.y / ball.w + seam.p.y / seam.w);
      A.subVectors(seam.p, joint.p).normalize();
      B.subVectors(joint.p, ball.p).normalize();
      C.copy(pos).addScaledVector(Y, this.h / 2 - HOOK_REST).sub(ball.p).normalize().negate();
      const top = A.dot(B), swivel = B.dot(C), bottom = Y.dot(C);
      potential += 2100 * (1 - top) + 950 * (1 - swivel) + 1300 * (1 - bottom)
        + HINGE / 2 * Math.max(0, 0.55 - top) ** 2 + SWIVEL / 2 * Math.max(0, 0.76 - swivel) ** 2
        + STOP / 2 * Math.max(0, CONE - bottom) ** 2 + BAR / 2 * (RING * B.dot(sewn.side)) ** 2;
    }
    // A contact projection can also put a stationary system uphill.
    // Reject that displacement instead of turning it into the next kick.
    const accept = potential <= this.energy;
    if (!accept) {
      this.pos.copy(this.posPrev); this.quat.copy(this.quatPrev);
      this.ball.p.copy(this.ball.old);
      for (let s = 0; s < 2; s++) {
        const { points, frames } = tapes[s];
        for (let i = s ? 2 : 0; i < LAST; i++) {
          points[i].p.copy(points[i].old);
          if (i) {
            const f = frames[i];
            f.side.copy(f.old); f.tangent.copy(f.oldTangent); f.normal.crossVectors(f.side, f.tangent);
          }
        }
      }
      potential = this.energy;
    }
    const available = (this.energy - potential) / (1 + 2 * DT);
    if (kinetic > available) {
      const scale = Math.sqrt(available / kinetic);
      this.vel.multiplyScalar(scale);
      this.ang.multiplyScalar(scale);
      this.ball.v.multiplyScalar(scale);
      for (let s = 0; s < 2; s++) {
        const { points, frames } = tapes[s];
        for (let i = s ? 2 : 0; i < LAST; i++) {
          points[i].v.multiplyScalar(scale);
          if (i) frames[i].spin *= scale;
        }
      }
    }
    this.energy = potential + Math.min(kinetic, available);
    return accept;
  }

  private load() {
    const { seam, joint, ball, slot, tapes, sewn, pinch } = this;
    R.set(0, this.h / 2 - HOOK_REST, 0).applyQuaternion(this.quat);
    slot.p.addVectors(this.pos, R);
    if (this.flat) {
      A.set(0, this.h / 2 - HOOK_REST, 0).applyQuaternion(this.quatPrev).add(this.posPrev);
      slot.v.subVectors(slot.p, A).multiplyScalar(1 / DT);
    } else this.at(R, slot.v);
    seam.v.y -= DT * G; joint.v.y -= DT * G; ball.v.y -= DT * G;
    const drag = 1 - (this.held ? 11 : 4) * DT;
    seam.v.multiplyScalar(drag); joint.v.multiplyScalar(drag); ball.v.multiplyScalar(drag);
    tapes[0].forces(); tapes[1].forces();
    const w = pinch?.point.w ?? 0;
    if (pinch) {
      const { point, to } = pinch;
      // Implicit point spring. A grain of cloth weighs much less than a
      // fingertip, so an explicit dashpot here would be numerically stiff.
      const k = PINCH, damp = 290;
      A.subVectors(to, point.p).clampLength(0, 0.85).multiplyScalar(k);
      const scale = 1 / (1 + DT * w * (damp + DT * k));
      point.v.addScaledVector(A, DT * w).multiplyScalar(scale);
      point.w *= scale;
    }
    this.hinge(seam, joint, ball, LENGTH, RING, 2100);
    this.hinge(joint, ball, slot, RING, HOOK, 950);
    // The bar can turn in the sewn loop, but cannot tip through its sides.
    const skew = A.subVectors(joint.p, ball.p).dot(sewn.side);
    const force = BAR * skew + 230 * (B.subVectors(joint.v, ball.v).dot(sewn.side) + sewn.spin * A.dot(sewn.normal));
    joint.v.addScaledVector(sewn.side, -DT * force * joint.w);
    ball.v.addScaledVector(sewn.side, DT * force * ball.w);
    sewn.torque -= force * A.dot(sewn.normal);

    // Slot pivot. A progressive stop keeps the collar above the card's
    // edge. No axial torsion is transmitted across the swivel.
    const axis = A.copy(R).normalize(), hook = B.subVectors(ball.p, slot.p).normalize();
    const cos = axis.dot(hook);
    const k = 1300 + STOP * Math.max(0, CONE - cos);
    C.copy(axis).addScaledVector(hook, -cos).multiplyScalar(k / HOOK);
    D.subVectors(ball.v, slot.v).addScaledVector(T.crossVectors(this.ang, hook), -HOOK);
    C.addScaledVector(D, -34).multiplyScalar(DT);
    ball.v.addScaledVector(C, ball.w);
    if (!this.flat) {
      this.momentum.addScaledVector(D.crossVectors(axis, hook), k * DT);
      this.impulse(R, C.negate());
      this.at(R, slot.v);
    }
    slot.w = this.flat ? 0 : this.weight(R, hook);
    this.suspension.solve(slot, C);
    if (pinch) pinch.point.w = w;
    if (!this.flat) this.impulse(R, C);
  }

  private hinge(p: Point, q: Point, r: Point, l: number, m: number, stiffness: number) {
    A.subVectors(p.p, q.p).multiplyScalar(1 / l);
    B.subVectors(q.p, r.p).multiplyScalar(1 / m);
    const k = stiffness + (r === this.slot ? SWIVEL * Math.max(0, 0.76 - A.dot(B)) : HINGE * Math.max(0, 0.55 - A.dot(B)));
    C.subVectors(A, B).multiplyScalar(k);
    D.subVectors(p.v, q.v).multiplyScalar(1 / l).addScaledVector(F.subVectors(r.v, q.v), 1 / m);
    C.addScaledVector(D, 32).multiplyScalar(DT);
    p.v.addScaledVector(C, -p.w / l);
    q.v.addScaledVector(C, q.w * (1 / l + 1 / m));
    if (r === this.slot) {
      if (!this.flat) { this.impulse(R, C.multiplyScalar(-1 / m)); this.at(R, r.v); }
    } else r.v.addScaledVector(C, -r.w / m);
  }

  private axes() {
    X.copy(RIGHT).applyQuaternion(this.quat);
    Y.copy(UP).applyQuaternion(this.quat);
    Z.copy(FRONT).applyQuaternion(this.quat);
  }
  private clearance() {
    return WALL + Math.abs(X.z) * this.w / 2 + Math.abs(Y.z) * this.h / 2 + Math.abs(Z.z) * this.thickness / 2;
  }
  private wall() {
    this.axes();
    const x = this.w / 2, y = this.h / 2, z = this.thickness / 2;
    // Solve the whole support edge before integrating. Picking just one
    // deepest corner makes a card held against the wall rock back and forth.
    const low = this.pos.z - Math.abs(X.z) * x - Math.abs(Y.z) * y - Math.abs(Z.z) * z;
    if (low - WALL > 0.005 + DT * (5.3 * this.ang.length() + Math.abs(this.vel.z))) return;
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < 4; i++) {
        R.copy(X).multiplyScalar(i & 1 ? -x : x).addScaledVector(Y, i & 2 ? -y : y).addScaledVector(Z, Z.z > 0 ? -z : z);
        const gap = this.pos.z + R.z - WALL;
        const vn = this.at(R, A).z + Math.max(0, gap - 0.001) / DT;
        if (vn >= 0) continue;
        const j = -vn / this.weight(R, FRONT);
        this.impulse(R, B.copy(FRONT).multiplyScalar(j));
        this.at(R, A).z = 0;
        const speed = A.length();
        if (speed > 1e-7) {
          A.normalize();
          this.impulse(R, A.multiplyScalar(-Math.min(0.2 * j, speed / this.weight(R, A))));
        }
      }
    }
  }

  private contacts() {
    const { tapes, sewn, joint, seam, ball } = this;
    this.contact(ball, null, 0.24);
    // The wire extends past both sides of the webbing. Include the
    // shoulders of the D-ring, not just the bar hidden in the loop.
    this.contact(joint, sewn.side, 0.38);
    this.contact(seam, sewn.side, 0.2);
    for (let i = 2; i < LAST; i++) {
      const p = tapes[0].points[i], q = tapes[1].points[i];
      const l = tapes[0].frames[i], r = tapes[1].frames[i];
      // The two sewn layers slide past one another. Separate overlapping
      // sections along their common normal until they fan apart.
      if (i <= 6) {
        A.subVectors(p.p, q.p);
        B.addVectors(l.normal, r.normal).normalize();
        C.addVectors(l.side, r.side).normalize();
        const over = this.width - Math.abs(C.dot(A));
        const gap = 0.15 + 0.5 * Math.max(0, over) * Math.abs(B.dot(l.side) - B.dot(r.side)) - A.dot(B);
        if (over > 0 && gap > 0 && B.lengthSq() > 0.5) {
          const d = Math.min(1, over * 5) * 0.5;
          p.p.addScaledVector(B, gap * d); q.p.addScaledVector(B, -gap * d);
          const vn = Math.min(0, B.dot(C.subVectors(p.v, q.v)));
          p.v.addScaledVector(B, -vn * d); q.v.addScaledVector(B, vn * d);
        }
      }
      this.contact(p, l.side, 0.105);
      this.contact(q, r.side, 0.105);
    }
  }

  private contact(q: Point, side: Vector3 | null, radius: number) {
    const { p, v } = q;
    const width = side ? this.width / 2 : 0;
    const floor = WALL + radius + (side ? width * Math.abs(side.z) : 0);
    if (p.z < floor) {
      p.z = floor;
      if (v.z < 0) {
        const friction = Math.max(0, 1 + 0.32 * v.z / (Math.sqrt(v.x * v.x + v.y * v.y) + 1e-7));
        v.set(v.x * friction, v.y * friction, 0);
      }
    }
    R.subVectors(p, this.pos);
    if (R.lengthSq() > 42) return;
    const x = R.dot(X), y = R.dot(Y), z = R.dot(Z);
    const dx = Math.abs(x) - this.w / 2 - radius - (side ? width * Math.abs(side.dot(X)) : 0);
    const dy = Math.abs(y) - this.h / 2 - radius - (side ? width * Math.abs(side.dot(Y)) : 0);
    const dz = Math.abs(z) - this.thickness / 2 - radius - (side ? width * Math.abs(side.dot(Z)) : 0);
    const gap = Math.max(dx, dy, dz);
    if (gap >= 0) return;
    const n = gap === dz ? A.copy(Z).multiplyScalar(z < 0 ? -1 : 1)
      : gap === dy ? A.copy(Y).multiplyScalar(y < 0 ? -1 : 1) : A.copy(X).multiplyScalar(x < 0 ? -1 : 1);
    p.addScaledVector(n, -gap);
    if (p.z < floor) { p.z = floor; v.z = Math.max(0, v.z); }
    B.subVectors(v, this.at(R, C));
    const vn = B.dot(n);
    if (vn >= 0) return;
    const j = -vn / (q.w + (this.flat ? 0 : this.weight(R, n)));
    B.addScaledVector(n, -vn);
    C.copy(n).multiplyScalar(j).addScaledVector(B, -Math.min(0.26 * j / (B.length() + 1e-7), 0.45 / q.w));
    v.addScaledVector(C, q.w);
    if (!this.flat) this.impulse(R, C.negate());
  }
}
