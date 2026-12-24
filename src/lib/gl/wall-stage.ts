import {
  DirectionalLight, Euler, Group, MathUtils, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Vector2, Vector3,
} from "three";
import { mix, seedOf, STRAP_CM, type CardDesign, type Join, type StrapWidth } from "@/lib/card/design";
import { prepare } from "@/lib/card/paint";
import { CARD_LONG, CARD_SHORT, cardCm } from "./geometry";
import { Lanyard } from "./lanyard";
import { HANG, HOOK_REST, restFrame, RING, StrapGeometry } from "./lanyard-geometry";
import { lightUniform } from "./material";
import { CardModel } from "./model";
import { getRenderer, LIGHT_DIRS, Loop, onContextRestored, reducedMotion, studioEnvironment } from "./renderer";
import { shadowMesh, ShadowUniforms } from "./shadow";

export type WallTile = { id: string; design: CardDesign; el: HTMLElement };

const FOV = 15;
/** Extra canvas above and below the window, so scrolling never outruns drawing. */
const OVERSCAN = 180;
const WALL = -1.7;
/** Cards swing from a point this far above their centre. */
const PIVOT = 12;
/** How many hung cards to hold on to before letting go of those furthest behind. */
const KEEP = 32;

type Item = {
  id: string;
  design: CardDesign;
  el: HTMLElement;
  box: { x: number; y: number; w: number; h: number };
  group: Group | null;
  model: CardModel | null;
  lanyard: Lanyard | null;
  shadow: ShadowUniforms | null;
  shadowMat: { dispose(): void } | null;
  state: "idle" | "loading" | "ready" | "warming" | "live";
  yaw: number; vYaw: number; toYaw: number; flipAt: number;
  roll: number; vRoll: number; pitch: number; vPitch: number;
  leanX: number; leanY: number;
  /** Each card hangs at its own slight angle. */
  rest: number;
  drop: number; vDrop: number;
  seen: number;
};

/** Where a still strap runs to, above its join. */
const RISE = 24, SPREAD = 3.8, BACK = -0.8;
const stills = new Map<string, StrapGeometry>();
/** Strap for a card hanging still, one per shape, shared by every tile. */
function stillStrap(width: StrapWidth, join: Join) {
  const key = `${width}|${join}`;
  let geo = stills.get(key);
  if (geo) return geo;
  const rows = 9;
  const strands = [-1, 1].map((s) => {
    const p = new Float32Array(rows * 3);
    for (let i = 0; i < rows; i++) { const k = i / (rows - 1); p.set([s * SPREAD * k, RISE * k, BACK * k], i * 3); }
    return p;
  }) as [Float32Array, Float32Array];
  stills.set(key, (geo = new StrapGeometry(rows, STRAP_CM[width], join)));
  geo.update(strands, restFrame());
  return geo;
}
const jointHeight = (it: Item) => cardCm(it.design.landscape).h / 2 - HOOK_REST + HANG;

/**
 * Every card in the gallery, drawn by one canvas that rides along with the
 * page. Tiles are ordinary links; this only paints what hangs in them.
 *
 *  - Off-screen cards cost nothing, and are freed once enough have gone by.
 *  - Cards are painted one per frame, nearest first, so scrolling stays smooth.
 *  - When nothing is moving, nothing is drawn.
 */
export class WallStage {
  private gl = getRenderer();
  private scene = new Scene();
  private cam = new PerspectiveCamera(FOV, 1, 10, 600);
  private quad = new PlaneGeometry(1, 1);
  private items = new Map<string, Item>();
  private loop: Loop;
  private ro: ResizeObserver;
  private offs: (() => void)[] = [];
  private size = { w: 1, h: 1 };
  private sized = "";
  private top = 0;
  private height = 0;
  private perCm = 28;
  private backs = false;
  private lastScroll = 0;
  private light = new Vector2();
  private lightTo = new Vector2();
  private tick = 0;

  constructor(private el: HTMLElement) {
    const key = new DirectionalLight(0xffffff, 1.55);
    key.position.set(-5, 8, 9);
    this.scene.add(key);
    this.scene.environment = studioEnvironment("#cdd0d3");
    const canvas = this.gl.domElement;
    canvas.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;will-change:transform";
    el.appendChild(canvas);
    this.loop = new Loop(this.frame, () => this.measure());
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(el);
    const onScroll = () => {
      const y = scrollY, d = y - this.lastScroll;
      this.lastScroll = y;
      if (!reducedMotion()) {
        const push = MathUtils.clamp(d, -70, 70);
        let i = 0;
        for (const it of this.items.values()) {
          if (it.state !== "live") continue;
          it.vPitch += push * 0.0042;
          it.vRoll += push * 0.0019 * (i++ % 2 ? 1 : -1);
        }
      }
      this.loop.kick();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      this.lightTo.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      this.loop.kick();
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", this.measure);
    addEventListener("pointermove", onMove, { passive: true });
    this.offs.push(
      () => removeEventListener("scroll", onScroll),
      () => removeEventListener("resize", this.measure),
      () => removeEventListener("pointermove", onMove),
      onContextRestored(() => { this.scene.environment = studioEnvironment("#cdd0d3"); this.loop.kick(); }),
    );
    this.lastScroll = scrollY;
    this.measure();
  }

  sync(tiles: WallTile[]) {
    const ids = new Set(tiles.map((t) => t.id));
    for (const it of this.items.values()) if (!ids.has(it.id)) { this.free(it); this.items.delete(it.id); }
    for (const t of tiles) {
      const it = this.items.get(t.id);
      if (it) { it.el = t.el; continue; }
      const side = this.backs ? Math.PI : 0;
      this.items.set(t.id, {
        ...t, box: { x: 0, y: 0, w: 0, h: 0 },
        group: null, model: null, lanyard: null, shadow: null, shadowMat: null, state: "idle",
        yaw: side, vYaw: 0, toYaw: side, flipAt: 0, roll: 0, vRoll: 0, pitch: 0, vPitch: 0, rest: restAngle(t.id), leanX: restAngle(t.id), leanY: 0,
        drop: 1, vDrop: 0, seen: 0,
      });
    }
    this.measure();
  }

  private measure = () => {
    const host = this.el.getBoundingClientRect();
    this.top = host.top + scrollY;
    this.height = host.height;
    this.size = { w: Math.max(1, Math.round(host.width)), h: innerHeight + OVERSCAN * 2 };
    let tile = 0;
    for (const it of this.items.values()) {
      const r = it.el.getBoundingClientRect();
      it.box = { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height };
      tile = tile || Math.min((r.height * 0.55) / CARD_LONG, (r.width * 0.56) / CARD_SHORT, (r.width * 0.84) / CARD_LONG);
    }
    if (tile) this.perCm = tile;
    const { w, h } = this.size;
    const canvas = this.gl.domElement;
    // Setting a canvas's size wipes it, so only do that when the size is new.
    const sized = `${w}x${h}@${this.loop.ratio}`, wiped = sized !== this.sized;
    if (wiped) {
      this.sized = sized;
      this.gl.setPixelRatio(this.loop.ratio);
      this.gl.setSize(w, h, false);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    this.cam.aspect = w / h;
    this.cam.clearViewOffset();
    this.cam.position.set(0, 0, h / this.perCm / 2 / Math.tan(MathUtils.degToRad(FOV / 2)));
    this.cam.updateProjectionMatrix();
    // Redraw before the browser next paints, or the wall would blink.
    if (wiped) this.frame(0);
    this.loop.kick();
  };

  /** Turn the whole wall, rippling out from the top left. */
  showBacks(backs: boolean) {
    if (backs === this.backs) return;
    this.backs = backs;
    const view = this.window();
    const now = performance.now();
    const still = reducedMotion();
    for (const it of this.items.values()) {
      const seen = it.state === "live" && it.box.y < view.b && it.box.y + it.box.h > view.t;
      if (seen && !still) {
        it.flipAt = now + ((it.box.x + (it.box.y - view.t)) / (it.box.w || 1)) * 75;
      } else {
        it.toYaw += Math.PI;
        it.yaw = it.toYaw;
        it.vYaw = 0;
      }
    }
    this.loop.kick();
  }

  hover(id: string, x: number, y: number) {
    const it = this.items.get(id);
    if (!it || reducedMotion()) return;
    it.leanX = x || y ? x * 0.5 : it.rest;
    it.leanY = y * 0.2;
    this.loop.kick();
  }

  private window() {
    const t = scrollY - this.top;
    return { t, b: t + innerHeight };
  }

  private build(it: Item) {
    const px = CARD_SHORT * this.perCm * this.loop.ratio;
    const model = new CardModel(Math.round(MathUtils.clamp(px * 1.35, 300, 720) / 64) * 64);
    model.update(it.design);
    const group = new Group();
    const shadow = new ShadowUniforms();
    const s = shadowMesh(shadow, this.quad);
    s.size.set((it.box.w / this.perCm) * 1.3, (it.box.h / this.perCm) * 1.3);
    s.tint.set(mix(it.design.backdrop, "#000000", 0.62));
    s.mesh.position.z = WALL;
    group.add(s.mesh, model.root);
    if (it.design.lanyard.on) {
      const l = (it.lanyard = new Lanyard(128)), y = jointHeight(it);
      l.update(it.design);
      l.strap.geometry = stillStrap(it.design.lanyard.width, it.design.lanyard.join);
      l.strap.position.y = l.join.position.y = l.ring.position.y = y;
      l.hook.position.y = y - RING;
      group.add(l.root);
    }
    it.model = model;
    it.group = group;
    it.shadow = shadow;
    it.shadowMat = s.mesh.material;
    // Let the driver compile this finish's shader off the main thread before the card is hung.
    it.state = "warming";
    this.gl.compileAsync(group, this.cam, this.scene).then(() => {
      if (it.group !== group) return;
      it.state = "live";
      this.loop.kick();
    });
    it.drop = reducedMotion() ? 0 : 1;
    it.vDrop = 0;
    it.vRoll = reducedMotion() ? 0 : 0.5 * (it.box.x % 2 ? 1 : -1);
    group.visible = false;
    this.scene.add(group);
  }

  private free(it: Item) {
    it.model?.dispose();
    it.lanyard?.dispose();
    it.shadowMat?.dispose();
    it.group?.removeFromParent();
    it.group = it.model = it.lanyard = it.shadow = it.shadowMat = null;
    if (it.state === "live" || it.state === "warming") it.state = "idle";
  }

  private frame = (dt: number): boolean => {
    const { w, h } = this.size;
    const view = this.window();
    this.tick++;
    let busy = false;

    this.light.lerp(this.lightTo, 1 - Math.exp(-5 * dt));
    if (this.light.distanceTo(this.lightTo) > 0.004) busy = true;
    euler.set(this.light.y * 0.3, this.light.x * 0.5, 0);
    this.scene.environmentRotation.copy(euler);
    q.setFromEuler(euler);
    lightUniform.value.forEach((v, i) => v.copy(LIGHT_DIRS[i]).applyQuaternion(q));

    // The canvas scrolls with the page and is only re-centred here, so what is
    // drawn stays glued to its tile even when the compositor scrolls ahead.
    const at = Math.round(MathUtils.clamp(view.t - OVERSCAN, -OVERSCAN, Math.max(-OVERSCAN, this.height - h + OVERSCAN)));
    this.gl.domElement.style.transform = `translate3d(0,${at}px,0)`;

    const near: Item[] = [];
    const show: Item[] = [];
    const past: Item[] = [];
    for (const it of this.items.values()) {
      const inside = it.box.y < at + h && it.box.y + it.box.h > at;
      const close = it.box.y < view.b + innerHeight * 0.9 && it.box.y + it.box.h > view.t - innerHeight * 0.6;
      if (inside && it.state === "live") { it.seen = this.tick; show.push(it); }
      else if (it.group) it.group.visible = false;
      if (close && it.state !== "live" && it.state !== "warming") near.push(it);
      if (!close && !inside && it.state === "live") past.push(it);
    }

    // One card's plates per frame, whatever is closest to the middle first.
    if (near.length) {
      const mid = (view.t + view.b) / 2;
      const first = near.reduce((a, b) => (Math.abs(a.box.y + a.box.h / 2 - mid) <= Math.abs(b.box.y + b.box.h / 2 - mid) ? a : b));
      if (first.state === "ready") this.build(first);
      for (const it of near) {
        if (it.state !== "idle") continue;
        it.state = "loading";
        prepare(it.design).then(() => { if (it.state === "loading") it.state = "ready"; this.loop.kick(); });
      }
      if (near.some((it) => it.state === "ready")) busy = true;
    }
    // Only cards out of reach are let go, or a big screen would free and rebuild the same ones for ever.
    const over = this.scene.children.length - KEEP;
    if (over > 0) past.sort((a, b) => a.seen - b.seen).slice(0, over).forEach((it) => this.free(it));

    const now = performance.now();
    this.gl.autoClear = false;
    this.gl.setScissorTest(false);
    this.gl.clear();
    this.gl.setScissorTest(true);
    for (const it of show) if (this.move(it, dt, now)) busy = true;
    for (const it of show) {
      const { x, y, w: tw, h: th } = it.box;
      const y0 = y - at;
      // Scissor to whole device pixels, so neighbouring tiles never bleed.
      this.gl.setScissor(Math.round(x), Math.round(h - y0 - th), Math.round(x + tw) - Math.round(x), Math.round(y0 + th) - Math.round(y0));
      it.group!.visible = true;
      it.group!.position.set((x + tw / 2 - w / 2) / this.perCm, (h / 2 - y0 - th * (it.design.lanyard.on ? 0.535 : 0.47)) / this.perCm + it.drop * 11, 0);
      this.gl.render(this.scene, this.cam);
      it.group!.visible = false;
    }
    return busy;
  };

  private move(it: Item, dt: number, now: number): boolean {
    if (it.flipAt && now >= it.flipAt) { it.flipAt = 0; it.toYaw += Math.PI; it.vRoll += 0.25; }
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      it.vYaw += ((it.toYaw + it.leanX - it.yaw) * 42 - it.vYaw * 6.4) * h;
      it.yaw += it.vYaw * h;
      it.vRoll += (-it.roll * 30 - it.vRoll * 1.9) * h;
      it.roll += it.vRoll * h;
      it.vPitch += ((it.leanY - it.pitch) * 34 - it.vPitch * 3) * h;
      it.pitch += it.vPitch * h;
      it.vDrop += (-it.drop * 60 - it.vDrop * 11) * h;
      it.drop += it.vDrop * h;
    }
    const hang = it.design.lanyard.on;
    const cm = cardCm(it.design.landscape);
    q.setFromEuler(euler.set(it.pitch, 0, it.roll * (hang ? 1 : 0.4)));
    const root = it.model!.root;
    p.set(0, -PIVOT, 0).applyQuaternion(q);
    root.position.set(p.x, p.y + PIVOT, p.z);
    root.quaternion.copy(q).multiply(turn.setFromAxisAngle(UP, it.yaw));
    root.updateMatrix();
    const shadow = it.shadow!;
    shadow.card(root.matrix, cm.w, cm.h, WALL, 0.62, it.design.finish === "acrylic" ? 0.5 : 1);
    if (it.lanyard) {
      const l = it.lanyard, y = jointHeight(it);
      l.root.position.copy(root.position);
      l.root.quaternion.copy(q);
      // The swivel lets the hook turn with the card while the strap stays put.
      l.hook.quaternion.setFromAxisAngle(UP, it.yaw);
      a.set(0, y, 0).applyQuaternion(q).add(root.position);
      b.set(0, y - HANG, 0).applyQuaternion(q).add(root.position);
      shadow.strip(1, a, b, 0.8, WALL, 0.5, 0.85);
      for (const i of [2, 3] as const) {
        b.set((i === 2 ? -1 : 1) * SPREAD, y + RISE, BACK).applyQuaternion(q).add(root.position);
        shadow.strip(i, a, b, STRAP_CM[it.design.lanyard.width], WALL, 0.62);
      }
    }
    const energy = Math.abs(it.vYaw) + Math.abs(it.toYaw + it.leanX - it.yaw) + Math.abs(it.vRoll) + Math.abs(it.roll) * 4
      + Math.abs(it.vPitch) + Math.abs(it.pitch - it.leanY) * 4 + Math.abs(it.vDrop) + Math.abs(it.drop) * 4;
    return !!it.flipAt || energy > 0.012;
  }

  dispose() {
    this.loop.stop();
    this.ro.disconnect();
    this.offs.forEach((f) => f());
    for (const it of this.items.values()) this.free(it);
    this.items.clear();
    this.quad.dispose();
    this.gl.setScissorTest(false);
    this.gl.autoClear = true;
    if (this.gl.domElement.parentElement === this.el) this.el.removeChild(this.gl.domElement);
  }
}
const restAngle = (id: string) => ((seedOf(id) % 1000) / 1000 - 0.5) * 0.3 - 0.1;
const UP = new Vector3(0, 1, 0);
const p = new Vector3(), a = new Vector3(), b = new Vector3();
const q = new Quaternion(), turn = new Quaternion();
const euler = new Euler();
