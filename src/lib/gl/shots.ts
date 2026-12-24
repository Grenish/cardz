import { CanvasTexture, Color, Euler, Group, Mesh, MeshBasicMaterial, NoColorSpace, PlaneGeometry, PointLight, SRGBColorSpace, Vector3, type Object3D } from "three";
import { contrast, luminance, mix, rng, seedOf, STRAP_CM, type CardDesign, type Placed, type Shot } from "@/lib/card/design";
import { drawPlaced, extent } from "@/lib/card/paint/back";
import { FLAT, Press } from "@/lib/card/paint/press";
import { bodyOf, inkFor, loudWall, paintBillboard, paintChorus, paintMural, paintName, paintNeon, type Area } from "@/lib/card/paint/wall";
import { loose, titleOf } from "@/lib/card/shots";
import { vinylOf } from "@/lib/card/stickers";
import { Darkroom, H, W, type Exposure } from "./darkroom";
import { cardCm } from "./geometry";
import { hang, Lanyard } from "./lanyard";
import { ribbonGeometry, StrapGeometry } from "./lanyard-geometry";
import { faceMaterial, THICKNESS } from "./material";
import { CardModel } from "./model";
import { WALL } from "./physics";
import { CardSim } from "./sim";

/** Everything a shot is made from. */
class Kit {
  readonly room: Darkroom;
  readonly w: number;
  readonly h: number;
  /** Which way the picture leans: 1 has the card on the right. */
  readonly side: 1 | -1;
  readonly on: boolean;
  private model = new CardModel(1024);
  private lanyard = new Lanyard(384);

  constructor(readonly d: CardDesign, readonly r: () => number) {
    this.room = new Darkroom(d.backdrop);
    this.model.update(d);
    this.model.hooked(false);
    ({ w: this.w, h: this.h } = cardCm(d.landscape));
    this.side = r() < 0.62 ? 1 : -1;
    this.on = d.lanyard.on;
    this.room.own(this.model);
    this.room.own(this.lanyard);
  }
  put<T extends Object3D>(o: T): T { this.room.scene.add(o); return o; }

  /** A copy of the card, sharing its paint. */
  card(at: [number, number, number], tilt: [number, number, number] = [0, 0, 0], order: "XYZ" | "ZYX" | "YXZ" = "XYZ"): Group {
    const g = this.model.root.clone();
    g.position.set(...at);
    g.quaternion.setFromEuler(new Euler(...tilt, order));
    return this.put(g);
  }

  /** The card on its lanyard, turned by `yaw`, after someone has let go of it. */
  hanging(yaw: number, tug?: { to: [number, number, number]; after: number }): Group {
    const { d, w, h } = this, sim = new CardSim("hang", w, h), strap = this.room.own(new StrapGeometry(sim.rows, STRAP_CM[d.lanyard.width], d.lanyard.join));
    sim.setSize(w, h, d.finish, THICKNESS[d.finish], STRAP_CM[d.lanyard.width]);
    sim.targetYaw = yaw;
    sim.rest();
    if (tug) {
      sim.grabAt(new Vector3(w * 0.3, -h * 0.42, 0));
      sim.dragTo(new Vector3(...tug.to));
      for (let t = 0; t < 0.7; t += 1 / 60) sim.step(1 / 60);
      sim.release();
      for (let t = 0; t < tug.after; t += 1 / 120) sim.step(1 / 120);
    }
    this.lanyard.update(d);
    this.lanyard.strap.geometry = strap;
    this.model.hooked(true);
    hang(sim, this.model.root, d.finish, strap, this.lanyard);
    this.put(this.lanyard.root);
    return this.put(this.model.root);
  }

  /** The card, held up by its lanyard if it has one. */
  shown(yaw: number, tug?: { to: [number, number, number]; after: number }): Group {
    return this.on ? this.hanging(yaw, tug) : this.card([0, 0, 0.6], [-0.06, yaw, this.side * -0.07]);
  }

  /**
   * The card to one side and the wall open beside it, seen from an angle. Returns the wall in
   * view and the part of it left for something large, tucked `tuck` centimetres behind the card.
   */
  beside(span: number, gap: number, y: number, tuck: number): { seen: Area; box: Area } {
    const { room, w, side } = this, x = side * ((span * W) / H / 2 - w / 2 - gap), turn = 0.3 * side;
    room.front(span, -x, y);
    room.orbit(turn, 0, 0);
    room.light(0.5 * side, 0.85, 1);
    room.reach(19, -x * 0.55, 0);
    const far = room.spot(-side * 0.915, 0, WALL).x, near = room.beyond(new Vector3((-side * w) / 2, 0, 0), WALL).x + side * tuck;
    // Lettering has to clear the top and bottom where the wall is closest.
    const t = Math.min(room.spot(-side * 0.915, 0.8, WALL).y, room.spot(0, 0.8, WALL).y), b = Math.max(room.spot(-side * 0.915, -0.8, WALL).y, room.spot(0, -0.8, WALL).y);
    return { seen: room.seen(WALL, 0.5), box: { l: Math.min(far, near), r: Math.max(far, near), t, b } };
  }

  /** Something from the back, peeled off and enlarged. */
  peel(it: Placed, cm: number, curl: number, along: number): Mesh {
    const { w, h } = extent(it), pad = 1.12, k = (512 / Math.max(w, h)) * pad, p = new Press(w * pad, h * pad, Math.round(Math.min(w, h) * k));
    p.base(null, { h: FLAT, r: 118, m: 0 });
    drawPlaced(p, { ...it, x: (w * pad) / 2, y: (h * pad) / 2, rot: 0 });
    const tex = (el: HTMLCanvasElement, srgb: boolean) => { const t = this.room.own(new CanvasTexture(el)); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.anisotropy = 8; return t; };
    const cw = (cm * w) / Math.max(w, h) * pad, ch = (cm * h) / Math.max(w, h) * pad, el = p.color.canvas;
    const m = this.room.own(faceMaterial("gloss", tex(el, true), tex(p.surf.canvas, false), { w: cw, h: ch }, { w: el.width, h: el.height }));
    // Averaging many exposures softens the cut edge, so it needn't be blended.
    if (m.normalMap) this.room.own(m.normalMap);
    m.alphaTest = 0.55;
    m.clearcoat = 0.4;
    const g = this.room.own(new PlaneGeometry(cw, ch, 18, 18)), at = g.attributes.position, cos = Math.cos(along), sin = Math.sin(along);
    for (let i = 0; i < at.count; i++) { const s = at.getX(i) * cos + at.getY(i) * sin; at.setZ(i, curl * s * s); }
    g.computeVertexNormals();
    return this.put(new Mesh(g, m));
  }
  ribbon(points: [number, number, number][], width: number, twist: (t: number) => number, reads: 1 | -1): Mesh {
    this.lanyard.update(this.d);
    return this.put(new Mesh(this.room.own(ribbonGeometry(points.map((p) => new Vector3(...p)), width, STRAP_CM[this.d.lanyard.width], twist, reads)), this.lanyard.strap.material));
  }
}

/** Where the middle of the name is on the card, from its centre, as a share of its size. */
const NAME: Record<CardDesign["layout"], [[number, number], [number, number]]> = {
  badge: [[-0.08, -0.12], [0.18, 0.18]], monogram: [[-0.1, 0.02], [0.12, 0.05]], portrait: [[-0.05, -0.16], [0.16, 0.16]], poster: [[-0.08, -0.24], [-0.1, -0.18]],
  stack: [[-0.12, -0.27], [-0.12, -0.14]], ticket: [[-0.08, 0.0], [-0.14, -0.1]], spine: [[-0.18, -0.05], [-0.05, -0.2]], calling: [[0, -0.04], [0, -0.04]], pass: [[0, -0.05], [0, 0]],
};

const shots: Record<Shot, (k: Kit) => Exposure | void> = {
  /** Their name, wall-sized, with the card hanging in front of the end of it. */
  headline(k) {
    const { d, room, h, side, on } = k, wide = d.landscape, { seen, box } = k.beside(wide ? 11.4 : 12, wide ? 0.9 : 1.5, on ? 0.5 : 0, -0.15), color = d.backdrop, ink = inkFor(d, color);
    room.wall(WALL, color, d.scene, paintName(d, seen, box, color, ink, side > 0 ? "left" : "right"), seen);
    k.shown(-0.34 * side, { to: [side * 3.4, -h * 0.42 + 0.6, 2.4], after: 0.2 });
  },

  /** The name shouted from edge to edge, with the card thrown at the middle of it. */
  chorus(k) {
    const { d, room, side, r } = k, color = loudWall(d), ink = inkFor(d, color, 2.2);
    room.front(d.landscape ? 9.6 : 11);
    room.wall(-1.6, color, "plain", paintChorus(d, room.seen(-1.6, 1), color, ink, -9 * side, r()), room.seen(-1.6, 1));
    room.light(-0.5 * side, 0.9, 1);
    k.card([0, 0, 1.6], [-0.14, 0.3 * side, 0.1 * side]);
  },

  /** Wound through a ribbon of its own strap. */
  ribbon(k) {
    const { d, room, w, h, side } = k, s = side, H2 = h / 2, wide = d.landscape;
    const color = [d.backdrop, loudWall(d)].find((c) => contrast(c, d.lanyard.color) > 1.5 && contrast(c, bodyOf(d)) > 1.25) ?? mix(d.backdrop, luminance(d.backdrop) > 0.4 ? "#ffffff" : "#000000", 0.6);
    room.front(wide ? 10.4 : 11.6);
    room.wall(-3.4, color, d.scene === "plain" || d.scene === "fade" ? d.scene : "plain");
    room.light(0.45 * s, 0.9, 1, 0.16);
    // The strap passes in front of the bottom edge, so it hangs lower on a card with its name down there.
    const low = ["stack", "poster", "spine"].includes(d.layout), dip = wide ? 1.25 : low ? 0.75 : 0;
    k.card([0.2 * s, low && !wide ? 0.5 : 0, 0.4], [-0.12, -0.36 * s, 0.12 * s]);
    const q = (x: number, y: number, z: number): [number, number, number] => [x * s, y, z];
    k.ribbon([
      q(-17, H2 * 0.2, -1.5), q(-11.5, H2 * 0.72, 0.4), q(-6.5, H2 * 0.45, -0.6), q(-w * 0.35, H2 * 0.18, -1.9), q(w * 0.75, H2 * 0.46, -1.8), q(w * 0.5 + 4.2, H2 * 0.62, -0.2),
      q(w * 0.5 + 5, -H2 * 0.18, 1.7), q(w * 0.5 + 0.8, -H2 * 0.66 - dip, 2.6), q(-w * 0.3, -H2 * 0.98 - dip, 2.5), q(-w * 0.5 - 4.4, -H2 * 0.86 - dip * 0.7, 0.9), q(-16, -H2 * 0.6, -1),
    ], wide ? 1.9 : 2.3, (t) => Math.sin(t * Math.PI * 2.3) * 0.85 + t * 0.5, s > 0 ? -1 : 1);
  },

  /** Turning over in the dark, caught by a strobe five times on one frame. */
  flash(k) {
    const { d, room, w, h, side } = k, wide = d.landscape, dark = mix(mix(d.accent, d.backdrop, 0.4), "#04050a", 0.9), pops = 6, end = wide ? 4.6 : 6;
    room.front(wide ? 11 : 11.6);
    room.wall(-5, dark, "glow");
    room.light(0.5 * side, 0.7, 1);
    const g = k.card([0, 0, 0]);
    return {
      frames: 72, gain: 2.3,
      move: (t) => {
        // The last flash takes nearly half the light; the ones before it fade back into the dark.
        const last = t > 0.565, n = last ? pops - 1 : Math.floor(((t / 0.565) ** 0.72) * (pops - 1)), e = n / (pops - 1);
        // The ghosts crowd up behind; the last one stands clear of them.
        g.position.set(side * (last ? end * 0.86 : end * (1.5 * e - 1.2) - (wide ? 0.6 : 0)), Math.sin(e * Math.PI) * h * 0.09 - 0.1, -2.6 + e * 3 + (last ? 0.4 : 0));
        g.quaternion.setFromEuler(new Euler(-0.08, side * (-Math.PI * (1 - e) - 0.26 * e), side * (-0.46 + e * 0.54), "ZYX"));
        void w;
      },
    };
  },

  /** Spread like a peacock's tail, backs showing between the fronts. */
  fan(k) {
    const { d, room, h, side } = k, wide = d.landscape, wings = wide ? 4 : 5, arm = wide ? 7.4 : 8.2, thick = THICKNESS[d.finish] + 0.07;
    const color = [d.backdrop, loudWall(d)].find((c) => contrast(c, bodyOf(d)) > 1.3) ?? loudWall(d), low = wide ? 1.1 : 0.9;
    room.front(wide ? 11.4 : 12.4);
    room.wall(-2, color, d.scene === "stripes" ? "plain" : d.scene);
    room.light(-0.45 * side, 0.95, 1, 0.1);
    for (let i = wings; i >= 1; i--) for (const s of [side, -side]) {
      const a = s * i * (wide ? 0.4 : 0.3), over = d.back.items.length > 0 && i % 2 === 1;
      // The pivot is under the thumb, just below the card.
      k.card([-Math.sin(a) * arm, Math.cos(a) * arm - arm - low, -i * thick * 2 + (s === side ? thick : 0)], [0, over ? Math.PI : 0, over ? -a : a], "YXZ");
    }
    k.card([0, -low + 0.55, 0.75], [-0.05, side * -0.12, 0]);
    void h;
  },

  /** The whole print run laid out, and yours picked up. */
  swarm(k) {
    const { d, room, w, h, side } = k, gx = w + 0.5, gy = h + 0.5, wide = d.landscape, both = d.back.items.length > 0;
    const color = [loudWall(d), d.backdrop].find((c) => contrast(c, bodyOf(d)) > 1.3) ?? d.backdrop;
    room.look([side * -7.5, wide ? -9 : -10.5, wide ? 21 : 24], [side * 0.3, wide ? 0.1 : 0.2, 0], 27, side * -0.3);
    room.wall(-0.12, color);
    room.light(-0.6 * side, 0.75, 1, 0.12);
    room.reach(24);
    const cols = wide ? 3 : 4, rows = wide ? 4 : 3;
    for (let y = -rows; y <= rows; y++) for (let x = -cols; x <= cols; x++) {
      const px = (x + (y % 2 ? 0.5 : 0)) * gx, py = y * gy;
      if (!x && !y) continue;
      k.card([px, py, 0], [0, both && (x + y * 2) % 3 === 0 ? Math.PI : 0, 0]);
    }
    k.card([side * -0.5, wide ? -0.5 : -0.7, 4.2], [0.2, side * -0.16, side * 0.16]);
    return { lens: 0.22, focus: new Vector3(0, 0, 4.2) };
  },

  /** Close enough to feel it, with a lens wide open. */
  macro(k) {
    const { d, room, w, h, side } = k, wide = d.landscape, [nx, ny] = NAME[d.layout][wide ? 1 : 0], at = new Vector3(nx * w * 0.5, ny * h, THICKNESS[d.finish] / 2);
    room.look([at.x - side * 3.4, at.y - 6.4, 7.6], [at.x + side * 0.1, at.y + 0.25, 0], wide ? 34 : 27, side * -0.3);
    room.wall(-0.9, d.backdrop, d.scene === "glow" || d.scene === "fade" ? d.scene : "plain");
    // Raking, so every thread, pebble and letter throws a shadow.
    room.light(1.1 * side, 1, 0.6, 0.1);
    room.reach(12);
    k.card([0, 0, 0]);
    return { frames: 72, lens: 0.34, focus: at };
  },

  /** Flat on the floor, looking up the strap at a wall of their name. */
  tower(k) {
    const { d, room, h, side } = k, wide = d.landscape, color = loudWall(d), area: Area = { l: -34, r: 34, t: 46, b: -16 };
    room.look([side * 2.2, -h / 2 - (wide ? 5 : 3.8), wide ? 9.6 : 9], [side * -0.4, h / 2 - (wide ? 1.4 : 3.2), 0], 46, side * 0.36);
    room.wall(WALL, color, "glow", paintChorus(d, area, color, mix(color, luminance(color) > 0.12 ? "#000000" : "#ffffff", 0.24), 0, 0.2, 5.4), area);
    room.light(0.4 * side, 1, 0.9);
    room.reach(24, 0, 8);
    k.hanging(-0.22 * side, { to: [side * 2.2, -h * 0.42 + 0.4, 1.6], after: 0.24 });
    return { lens: 0.07, focus: new Vector3(0, 0, 0) };
  },

  /** Every sticker on the back, off the back. */
  burst(k) {
    const { d, room, w, h, side, r } = k, set = loose(d), wide = d.landscape;
    const color = [r() < 0.5 ? d.back.color : d.backdrop, d.backdrop, loudWall(d)].find((c) => contrast(c, bodyOf(d)) > 1.3) ?? d.backdrop;
    room.front(wide ? 10.8 : 12, 0, 0, 30);
    room.wall(-3.2, color, d.scene);
    room.light(0.45 * side, 0.9, 1, 0.16);
    k.card([0, 0, 0], [-0.1, -0.3 * side, 0.12 * side]);
    const bits: { m: Mesh; from: Vector3 }[] = [], taken: [number, number, number][] = [], far = room.cam.position.z;
    // Try places at random, biggest pieces first, and keep the ones with elbow room.
    for (let tries = 0, i = 0; tries < 900 && i < 26; tries++) {
      const it = set[i % set.length], near = i > 0 && i % 9 === 8, cm = (it.t === "note" ? 4.6 : 3.5) * (near ? 0.8 : 1.08 - Math.min(0.5, i * 0.024)) * (0.86 + r() * 0.28);
      const z = near ? 5 + r() * 3 : -1.9 + r() * 4, k2 = (far - z) / far, x = (r() * 2 - 1) * 12 * k2, y = (r() * 2 - 1) * 6.4 * k2;
      // As the lens sees it, measured at the card's depth.
      const sx = x / k2, sy = y / k2, sr = (cm * 0.46) / k2;
      if (Math.abs(sx) < w / 2 + sr * 0.72 && Math.abs(sy) < h / 2 + sr * 0.6) continue;
      if (near && Math.hypot(sx / 11.4, sy / 6) < 0.86) continue;
      if (taken.some(([a, b, c]) => Math.hypot(a - sx, b - sy) < (c + sr) * 0.93)) continue;
      taken.push([sx, sy, sr]);
      i++;
      const m = k.peel(it, cm, (r() - 0.5) * 0.14, r() * 3);
      m.position.set(x, y, z);
      // Metal turned too far shows only the dark end of the room.
      const tip = it.t === "sticker" && ["gold", "holo"].includes(vinylOf(it)) ? 0.5 : 1;
      m.quaternion.setFromEuler(new Euler((r() - 0.5) * 0.95 * tip, (r() - 0.5) * 1.1 * tip, ((it.rot + (r() - 0.5) * 90) * Math.PI) / 180));
      bits.push({ m, from: m.position.clone() });
    }
    // Still flying: the further out, the more they smear.
    return { frames: 64, lens: 0.3, focus: new Vector3(0, 0, 0.2), move: (t) => bits.forEach(({ m, from }) => m.position.copy(from).multiplyScalar(0.985 + t * 0.015)) };
  },

  /** What they drew on the back, painted on the wall behind the front. */
  mural(k) {
    const { d, room, h, side, on } = k, wide = d.landscape, { seen, box } = k.beside(wide ? 11.2 : 11.8, wide ? 0.8 : 1.4, on ? 0.5 : 0, -0.6);
    room.wall(WALL, d.back.color, "plain", paintMural(d, seen, box), seen);
    k.shown(-0.34 * side, { to: [side * 3.2, -h * 0.42 + 0.5, 2.2], after: 0.2 });
  },

  /** Their photo, pasted up as big as a building in one colour of ink. */
  billboard(k) {
    const { d, room, h, side, on } = k, wide = d.landscape, { seen } = k.beside(wide ? 11.2 : 11.8, wide ? 0.8 : 1.4, on ? 0.5 : 0, 0), color = loudWall(d);
    const ink = luminance(color) > 0.18 ? mix(d.ink, "#0a0b12", luminance(d.ink) > 0.12 ? 0.9 : 0.2) : mix(color, "#ffffff", 0.9);
    const box: Area = side > 0 ? { ...seen, r: seen.l + (seen.r - seen.l) * 0.76 } : { ...seen, l: seen.r - (seen.r - seen.l) * 0.76 };
    room.wall(WALL, color, "plain", paintBillboard(d, seen, box, color, ink, side > 0 ? "right" : "left"), seen);
    k.shown(-0.32 * side, { to: [side * 3.2, -h * 0.42 + 0.5, 2.2], after: 0.2 });
  },

  /** After dark, by the light of their own name. */
  neon(k) {
    const { d, room, h, side, on } = k, wide = d.landscape, { seen, box } = k.beside(wide ? 11.4 : 12, wide ? 0.9 : 1.5, on ? 0.5 : 0, -0.4);
    const tube = [d.accent, d.lanyard.color, d.edge, d.lanyard.color2, d.backdrop].reduce((a, c) => (glow(c) > glow(a) + 0.08 ? c : a), d.accent), light = lift(tube);
    const dark = mix(mix(d.backdrop, tube, 0.35), "#04050a", 0.86);
    const { halo, tubes, middle } = paintNeon(d, seen, box, dark, light, side > 0 ? "left" : "right");
    room.wall(WALL, dark, "plain", halo, seen);
    const t = room.own(new CanvasTexture(tubes));
    t.colorSpace = SRGBColorSpace;
    // The tube stands off the wall on its clips, and is far brighter than anything it lights.
    const sign = k.put(new Mesh(room.own(new PlaneGeometry(seen.r - seen.l, seen.t - seen.b)), room.own(new MeshBasicMaterial({ map: t, alphaTest: 0.5, color: new Color(3.2, 3.2, 3.2), toneMapped: false }))));
    sign.position.set((seen.l + seen.r) / 2, (seen.t + seen.b) / 2, WALL + 0.35);
    const lamp = new PointLight(light, 260, 0, 1.7);
    lamp.position.set(middle[0], middle[1], 1.4);
    k.put(lamp);
    room.scene.environmentIntensity = 0.3;
    room.key.color.set(mix(light, "#ffffff", 0.75));
    room.dim = 0.35;
    k.shown(-0.36 * side, { to: [side * 3, -h * 0.42 + 0.5, 2.2], after: 0.2 });
    return { frames: 40 };
  },
};
const channels = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const glow = (hex: string) => { const c = channels(hex); return (Math.max(...c) - Math.min(...c)) / 255; };
/** The same hue as bright as it goes. Greys come out a cool white. */
function lift(hex: string): string {
  if (glow(hex) < 0.12) return "#cfe2ff";
  const c = channels(hex), top = Math.max(...c), low = Math.min(...c);
  return `#${c.map((v) => Math.round(40 + ((v - low) / (top - low)) * 215).toString(16).padStart(2, "0")).join("")}`;
}

/** Take one picture. The design must have been through `prepare`. */
export async function shoot(d: CardDesign, shot: Shot): Promise<string> {
  const k = new Kit(d, rng(seedOf(`${shot}|${titleOf(d)}|${d.seed}`)));
  try { return await k.room.expose(shots[shot](k) ?? {}); } finally { k.room.dispose(); }
}
