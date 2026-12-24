import {
  Color, DirectionalLight, Euler, MathUtils, PerspectiveCamera, Plane, Quaternion, Raycaster, Scene, Vector2, Vector3, Mesh,
} from "three";
import { DEFAULT_DESIGN, mix, SCENES, STRAP_CM, type CardDesign } from "@/lib/card/design";
import { isPrepared, prepare } from "@/lib/card/paint";
import { imageFor } from "@/lib/card/paint/images";
import { cardCm } from "./geometry";
import { Lanyard } from "./lanyard";
import { StrapGeometry, type Sheet } from "./lanyard-geometry";
import { faceMaterial, lightUniform, THICKNESS } from "./material";
import { CardModel } from "./model";
import { getRenderer, LIGHT_DIRS, Loop, onContextRestored, reducedMotion, studioEnvironment } from "./renderer";
import { backdropMesh, ShadowUniforms } from "./shadow";
import { CardSim } from "./sim";

export type View = "hang" | "close" | "draw" | "strap";
export type Insets = { top: number; right: number; bottom: number; left: number };
export type Rect = { x: number; y: number; w: number; h: number };

const FOV = 24;
const WALL = -2;
/** Resting angle in the display views: enough to show an edge and catch the window light. */
const REST = -0.2;
const TEX = 1024;

/** One card, full physics, close enough to touch. Used by the studio and the card page. */
export class StudioStage {
  private gl = getRenderer();
  private scene = new Scene();
  private cam = new PerspectiveCamera(FOV, 1, 1, 400);
  private model = new CardModel(TEX);
  private sim: CardSim;
  private lanyard = new Lanyard(256);
  private strap: StrapGeometry | null = null;
  private shadow = new ShadowUniforms();
  private paper = backdropMesh(this.shadow);
  private loop: Loop;
  private el: HTMLElement;
  private ro: ResizeObserver;
  private offs: (() => void)[] = [];

  private design: CardDesign = DEFAULT_DESIGN;
  /** Ready to paint on the next frame. */
  private wanted: CardDesign | null = null;
  private lifted: string | null = null;
  private painted = false;
  private view: View = "hang";
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private size = { w: 0, h: 0 };
  /** Animated camera: focus height, centimetres shown vertically, and screen offset. */
  private now = { y: 1, span: 20, ox: 0, oy: 0 };
  private paperTo = new Color();
  private light = new Vector2();
  private lightTo = new Vector2();
  private settledRect = "";

  onRect: ((r: Rect | null) => void) | null = null;
  onSide: ((back: boolean) => void) | null = null;
  onReady: (() => void) | null = null;

  constructor(el: HTMLElement, opts: { drop: boolean }) {
    this.el = el;
    this.sim = new CardSim("hang", 5.4, 8.56);
    this.paper.mesh.position.z = WALL;
    const key = new DirectionalLight(0xffffff, 1.55);
    key.position.set(-5, 8, 9);
    this.scene.add(this.paper.mesh, this.model.root, this.lanyard.root, key);
    this.model.root.visible = this.lanyard.root.visible = false;
    this.sim.leanTo(REST, 0);
    this.loop = new Loop(this.frame, () => this.resize());
    this.drop = opts.drop;

    const canvas = this.gl.domElement;
    el.appendChild(canvas);
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none;transform:none";
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.offs.push(onContextRestored(() => { this.applyEnv(); this.loop.kick(); }));
    this.bindPointer();
    this.resize();
  }
  private drop: boolean;

  setDesign(d: CardDesign, lifted: string | null = null) {
    this.lifted = lifted;
    this.asked = d;
    if (isPrepared(d, imageFor)) {
      this.wanted = d;
      return this.loop.kick();
    }
    // Never paint before the card's fonts and pictures are in: it would be set in
    // a fallback face. The card already on screen stays until this one is ready.
    prepare(d).then(() => {
      if (this.asked !== d) return;
      this.wanted = d;
      this.assetsArrived = true;
      this.loop.kick();
    });
  }
  private asked: CardDesign | null = null;
  private assetsArrived = false;

  private apply(d: CardDesign) {
    const first = !this.begun;
    this.begun = true;
    const o = this.design;
    this.model.update(d, this.lifted, this.assetsArrived);
    this.assetsArrived = false;
    this.lanyard.update(d);
    if (!this.strap || o.lanyard.width !== d.lanyard.width || o.lanyard.join !== d.lanyard.join) {
      this.strap?.dispose();
      this.strap = this.lanyard.strap.geometry = new StrapGeometry(this.sim.rows, STRAP_CM[d.lanyard.width], d.lanyard.join);
    }
    const { w, h } = cardCm(d.landscape);
    const mode = d.lanyard.on ? "hang" : "float";
    if (first || w !== this.sim.w || o.finish !== d.finish || o.lanyard.width !== d.lanyard.width) {
      this.sim.setSize(w, h, d.finish, THICKNESS[d.finish], STRAP_CM[d.lanyard.width]);
    }
    if (first || mode !== this.sim.mode) {
      this.sim.mode = mode;
      if (!first) this.sim.rest();
      else if (this.drop && !reducedMotion()) this.sim.dropIn();
      else this.sim.rest();
    } else if (o.landscape !== d.landscape) this.sim.rest();
    if (!first && o.finish !== d.finish) this.sim.nudge(3.2, -0.8);
    this.lanyard.root.visible = d.lanyard.on;
    this.model.root.visible = true;
    this.paperTo.set(d.backdrop);
    this.paper.scene.value = SCENES.indexOf(d.scene);
    if (first) this.paper.color.copy(this.paperTo);
    if (first || o.backdrop !== d.backdrop) this.envDue = first ? 0 : 0.18;
    this.design = d;
    if (first) {
      this.applyEnv();
      this.snapCamera();
      // Shaders compile off the main thread; the card drops in once they're ready.
      this.gl.compileAsync(this.scene, this.cam).then(() => {
        if (this.gone) return;
        this.painted = true;
        this.onReady?.();
        this.loop.kick();
        this.prewarm();
      });
    }
  }
  private begun = false;
  private gone = false;
  private envDue = -1;

  private applyEnv() {
    // A few steps of tint are indistinguishable, so round to reuse reflection maps.
    this.scene.environment = studioEnvironment(mix(this.design.backdrop, "#d0d2d4", 0.35));
    this.envDue = -1;
  }

  /** Compile the other finishes while idle, so trying them on never stutters. */
  private prewarm() {
    const run = () => {
      const s = new Scene();
      s.environment = this.scene.environment;
      s.add(new DirectionalLight());
      const m = this.model.root.children[0] as Mesh | undefined;
      const src = m?.material as ReturnType<typeof faceMaterial> | undefined;
      if (!m || !src?.map || !src.roughnessMap) return;
      const mats = (["cotton", "soft", "gloss", "steel", "acrylic"] as const).map((f) =>
        faceMaterial(f, src.map!, src.roughnessMap!, { w: 1, h: 1 }, { w: 8, h: 8 }));
      mats.forEach((mat) => s.add(new Mesh(m.geometry, mat)));
      this.gl.compileAsync(s, this.cam).catch(() => {});
    };
    if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 900);
  }

  setView(v: View) {
    this.view = v;
    const flat = v === "draw";
    this.sim.flat = flat;
    this.sim.leanTo(flat ? 0 : REST, 0);
    if (!flat) this.emitRect(null);
    this.sim.wake();
    this.loop.kick();
  }
  setInsets(i: Insets) { this.insets = i; this.sim.wake(); this.loop.kick(); }
  face(back: boolean) {
    if (this.sim.showingBack === back) return;
    this.sim.face(back);
    this.turned();
  }
  flip(dir: 1 | -1 = 1) { this.sim.flip(dir); this.turned(); }
  private turned() {
    if (reducedMotion()) this.sim.rest();
    this.onSide?.(this.sim.showingBack);
    this.loop.kick();
  }

  private target() {
    const { w, h } = cardCm(this.design.landscape);
    const on = this.design.lanyard.on;
    const free = {
      w: Math.max(80, this.size.w - this.insets.left - this.insets.right),
      h: Math.max(80, this.size.h - this.insets.top - this.insets.bottom),
    };
    let y = 0, tall = h * 1.45, wide = w * 1.5;
    if (this.view === "hang" && on) { y = 1.35; tall = h + 6.4; }
    if (this.view === "draw") { tall = h * 1.1; wide = w * 1.1; }
    if (this.view === "strap") { y = on ? h / 2 + 2.7 : 0; tall = on ? 10.5 : tall; wide = 6.4; }
    const pxPerCm = Math.min(free.h / tall, free.w / wide);
    return {
      y, span: this.size.h / pxPerCm,
      ox: (this.insets.left - this.insets.right) / 2, oy: (this.insets.top - this.insets.bottom) / 2,
    };
  }
  private snapCamera() { this.now = this.target(); this.placeCamera(); }
  private placeCamera() {
    const { w, h } = this.size;
    const n = this.now;
    this.cam.aspect = w / h;
    this.cam.position.set(0, n.y, n.span / 2 / Math.tan(MathUtils.degToRad(FOV / 2)));
    this.cam.setViewOffset(w, h, -n.ox, -n.oy, w, h);
  }

  private resize() {
    const w = Math.max(1, this.el.clientWidth), h = Math.max(1, this.el.clientHeight);
    const changed = w !== this.size.w || h !== this.size.h;
    const ratio = this.loop.ratio;
    if (!changed && this.gl.getPixelRatio() === ratio) return;
    this.gl.setDrawingBufferSize(w, h, ratio);
    this.gl.setScissorTest(false);
    this.gl.autoClear = true;
    if (changed) {
      this.size = { w, h };
      this.snapCamera();
      this.settledRect = "";
    }
    // Resizing clears WebGL immediately. Repaint before the observer
    // returns, without advancing the clock or interrupting a camera move.
    if (this.painted) this.gl.render(this.scene, this.cam);
    if (changed) this.loop.kick();
  }

  private frame = (dt: number): boolean => {
    if (this.wanted) { const d = this.wanted; this.wanted = null; this.apply(d); }
    if (!this.painted) return false;
    let busy = this.sim.step(dt);

    const to = this.target(), n = this.now, k = reducedMotion() ? 1 : 1 - Math.exp(-7.5 * dt);
    let gap = 0;
    for (const key of ["y", "span", "ox", "oy"] as const) {
      const diff = to[key] - n[key];
      gap = Math.max(gap, Math.abs(diff) / (key === "y" || key === "span" ? 1 : 40));
      n[key] += diff * k;
    }
    if (gap < 0.0015) Object.assign(n, to);
    else busy = true;
    this.placeCamera();

    this.paper.color.lerp(this.paperTo, 1 - Math.exp(-10 * dt));
    const p = this.paper.color, q = this.paperTo;
    if (Math.abs(p.r - q.r) + Math.abs(p.g - q.g) + Math.abs(p.b - q.b) > 0.002) busy = true;
    else p.copy(q);
    if (this.envDue >= 0 && (this.envDue -= dt) < 0) this.applyEnv();
    if (this.envDue >= 0) busy = true;

    // Moving the pointer walks the lights around the card, so foil and gloss come alive.
    this.light.lerp(this.lightTo, 1 - Math.exp(-6 * dt));
    if (this.light.distanceTo(this.lightTo) > 0.002) busy = true;
    this.turnLights();

    this.pose();
    this.gl.render(this.scene, this.cam);
    if (this.view === "draw") this.reportRect(gap < 0.0015);
    return busy;
  };

  private turnLights() {
    euler.set(this.light.y * 0.42, this.light.x * 0.62, 0);
    this.scene.environmentRotation.copy(euler);
    turn.setFromEuler(euler);
    lightUniform.value.forEach((v, i) => v.copy(LIGHT_DIRS[i]).applyQuaternion(turn));
  }

  private pose() {
    const { sim, model } = this;
    const now = sim.shown;
    model.root.position.copy(now.pos);
    model.root.quaternion.copy(now.quat);
    model.root.updateMatrixWorld();
    this.shadow.card(model.root.matrixWorld, sim.w, sim.h, WALL, 0.4, this.design.finish === "acrylic" ? 0.5 : 1);
    if (sim.mode !== "hang") return this.shadow.clearLanyard();

    sheet.at.copy(now.pos);
    sheet.w = sim.w;
    sheet.h = sim.h;
    model.root.matrixWorld.extractBasis(sheet.right, sheet.up, sheet.normal);
    sheet.depth = THICKNESS[this.design.finish] / 2;
    this.strap!.update(now.strands, now.frame, now.sides, sheet);
    this.lanyard.place(now.frame, now.ball, now.slot, sheet.right);
    this.shadow.strip(1, now.frame.joint, now.slot, 0.8, WALL, 0.3, 0.85);
    const mid = (sim.rows >> 1) * 3, end = (sim.rows - 1) * 3, wide = STRAP_CM[this.design.lanyard.width];
    now.strands.forEach((p, i) => {
      a.fromArray(p, 0);
      b.fromArray(p, mid);
      this.shadow.strip(i ? 3 : 2, a, b, wide, WALL, 0.4);
      this.shadow.strip(i ? 5 : 4, b, a.fromArray(p, end), wide, WALL, 0.4);
    });
  }

  /** Screen rectangle of the flat card, once it has stopped moving. */
  private reportRect(cameraStill: boolean) {
    const { sim } = this;
    if (!cameraStill || !sim.aligned) return;
    this.cam.updateMatrixWorld();
    const z = 0.05;
    a.set(-sim.w / 2, sim.h / 2, z).project(this.cam);
    b.set(sim.w / 2, -sim.h / 2, z).project(this.cam);
    const px = (x: number) => ((x + 1) / 2) * this.size.w, py = (y: number) => ((1 - y) / 2) * this.size.h;
    this.emitRect({ x: px(a.x), y: py(a.y), w: px(b.x) - px(a.x), h: py(b.y) - py(a.y) });
  }
  private emitRect(r: Rect | null) {
    const key = r ? [r.x, r.y, r.w, r.h].map((v) => v.toFixed(1)).join() : "";
    if (key === this.settledRect) return;
    this.settledRect = key;
    this.onRect?.(r);
  }

  private bindPointer() {
    const canvas = this.gl.domElement;
    const ray = new Raycaster(), ndc = new Vector2(), plane = new Plane(), hit = new Vector3(), fwd = new Vector3();
    let start: { x: number; y: number; t: number; card: boolean } | null = null;
    const aim = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      ray.setFromCamera(ndc, this.cam);
    };
    const down = (e: PointerEvent) => {
      if (!this.painted || this.view === "draw" || e.button) return;
      aim(e);
      const strap = this.sim.strapAt(ray.ray, STRAP_CM[this.design.lanyard.width] / 2);
      const on = ray.intersectObject(this.model.root, true)[0];
      if (!on && !strap) return;
      // Whichever is nearer the camera.
      const held = on && (!strap || on.distance < strap.point.distanceTo(ray.ray.origin)) ? on.point : strap!.point;
      canvas.setPointerCapture(e.pointerId);
      start = { x: e.clientX, y: e.clientY, t: performance.now(), card: held !== strap?.point };
      this.cam.getWorldDirection(fwd);
      plane.setFromNormalAndCoplanarPoint(fwd, held);
      if (start.card) this.sim.grabAt(held);
      else this.sim.pinchAt(strap!);
      canvas.style.cursor = "grabbing";
      this.loop.kick();
    };
    const move = (e: PointerEvent) => {
      if (!this.painted) return;
      aim(e);
      if (start) {
        if (ray.ray.intersectPlane(plane, hit)) this.sim.dragTo(hit);
      } else if (e.pointerType === "mouse" && this.view !== "draw") {
        this.sim.leanTo(REST * 0.6 + ndc.x * 0.3, -ndc.y * 0.12);
        const over = ray.intersectObject(this.model.root, true).length || this.sim.strapAt(ray.ray, STRAP_CM[this.design.lanyard.width] / 2);
        canvas.style.cursor = over ? "grab" : "";
      }
      if (this.view !== "draw") this.lightTo.copy(ndc);
      this.loop.kick();
    };
    const up = (e: PointerEvent) => {
      if (!start) return;
      const tap = start.card && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6 && performance.now() - start.t < 350;
      const side = e.clientX - canvas.getBoundingClientRect().left - this.size.w / 2 - this.now.ox;
      start = null;
      this.sim.release();
      canvas.style.cursor = "";
      if (tap && e.type === "pointerup") this.flip(side < 0 ? -1 : 1);
      this.loop.kick();
    };
    const leave = () => { if (!start) { this.sim.leanTo(this.view === "draw" ? 0 : REST, 0); this.lightTo.set(0, 0); this.loop.kick(); } };
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(k, f);
      this.offs.push(() => canvas.removeEventListener(k, f));
    };
    on("pointerdown", down); on("pointermove", move); on("pointerup", up); on("pointercancel", up); on("pointerleave", leave);
  }

  /** A clean studio shot at a fixed size, e.g. for link previews and downloads. */
  capture(w: number, h: number, back: boolean, type: "image/jpeg" | "image/png" = "image/jpeg"): string {
    const { sim } = this;
    const keep = { size: this.size, insets: this.insets, now: { ...this.now }, view: this.view, light: this.light.clone(), putBack: sim.save() };
    this.size = { w, h };
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.view = "hang";
    sim.targetYaw = (back ? Math.PI : 0) + REST;
    sim.rest();
    this.light.set(0, 0);
    this.gl.setDrawingBufferSize(w, h, 1);
    this.now = this.target();
    this.placeCamera();
    this.cam.updateProjectionMatrix();
    this.turnLights();
    this.pose();
    this.gl.render(this.scene, this.cam);
    // Copy out before yielding: the drawing buffer is only valid this task.
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d")!.drawImage(this.gl.domElement, 0, 0);
    const url = out.toDataURL(type, 0.86);

    this.view = keep.view;
    this.insets = keep.insets;
    this.light.copy(keep.light);
    keep.putBack();
    this.size = keep.size;
    this.gl.setDrawingBufferSize(keep.size.w, keep.size.h, this.loop.ratio);
    this.now = keep.now;
    this.pose();
    this.frame(0);
    this.loop.kick();
    return url;
  }

  dispose() {
    this.gone = true;
    this.loop.stop();
    this.ro.disconnect();
    this.offs.forEach((f) => f());
    this.model.dispose();
    this.lanyard.dispose();
    this.strap?.dispose();
    this.paper.mesh.geometry.dispose();
    this.paper.mesh.material.dispose();
    if (this.gl.domElement.parentElement === this.el) this.el.removeChild(this.gl.domElement);
    this.gl.domElement.style.cursor = "";
  }
}
const sheet: Sheet = { at: new Vector3(), right: new Vector3(), up: new Vector3(), normal: new Vector3(), depth: 0, wall: WALL, w: 0, h: 0 };
const a = new Vector3(), b = new Vector3();
const euler = new Euler(), turn = new Quaternion();
