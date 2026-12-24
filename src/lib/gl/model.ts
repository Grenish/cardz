import {
  CanvasTexture, Group, LinearMipmapLinearFilter, Mesh, NoColorSpace, SRGBColorSpace, type BufferGeometry, type MeshPhysicalMaterial,
} from "three";
import type { CardDesign } from "@/lib/card/design";
import { BackPainter, FrontPainter } from "@/lib/card/paint";
import { cardCm, cardGeometry } from "./geometry";
import { edgeMaterial, faceMaterial, THICKNESS, tintGlass, type FaceMaterial } from "./material";

type Side = { color: CanvasTexture; surf: CanvasTexture; mat: FaceMaterial; mesh: Mesh<BufferGeometry, FaceMaterial> };

function plate(el: HTMLCanvasElement, srgb: boolean): CanvasTexture {
  const t = new CanvasTexture(el);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** What the front is printed from. */
const FRONT = [
  "fields", "photo", "crop", "tone", "layout", "face", "stock", "stock2", "blend", "ink", "accent", "pattern", "seed", "print", "border",
] as const;

/** A card you can put in any scene. Repaints and re-uploads only the parts a change touches. */
export class CardModel {
  readonly root = new Group();
  private d: CardDesign | null = null;
  private frontP: FrontPainter | null = null;
  private backP: BackPainter | null = null;
  private front: Side | null = null;
  private back: Side | null = null;
  private edge: Mesh<BufferGeometry, MeshPhysicalMaterial> | null = null;

  /** `tex` is the short edge of each plate, in pixels. */
  constructor(private tex: number) {}

  /** `design` must have been through `prepare`. */
  update(d: CardDesign, lifted: string | null = null, assetsChanged = false) {
    const o = this.d;
    const resized = !o || o.landscape !== d.landscape;
    const refinish = resized || o.finish !== d.finish;
    if (resized) {
      this.release();
      this.frontP = new FrontPainter(d, this.tex);
      this.backP = new BackPainter(d, this.tex);
    }
    const frontP = this.frontP!, backP = this.backP!;

    const frontDirty = refinish || assetsChanged || FRONT
      .some((k) => o![k] !== d[k]) || o.lanyard.on !== d.lanyard.on
      // A printed border follows the card's edge.
      || (d.border !== "none" && (o.corner !== d.corner || o.shape !== d.shape));
    if (frontDirty) frontP.paint(d);
    if (assetsChanged) backP.reset();
    const backDirty = backP.paint(d, lifted);

    if (refinish) this.rebuild(d);
    else {
      if (frontDirty) this.front!.color.needsUpdate = this.front!.surf.needsUpdate = true;
      if (backDirty) this.back!.color.needsUpdate = this.back!.surf.needsUpdate = true;
    }
    if (refinish || o!.stock !== d.stock) {
      tintGlass(this.front!.mat, d.stock);
      tintGlass(this.back!.mat, d.stock);
    }
    this.hooked(d.lanyard.on);
    if (refinish || o!.corner !== d.corner || o!.shape !== d.shape || o!.lanyard.on !== d.lanyard.on) {
      const g = cardGeometry(d.landscape, d.shape, d.corner, d.lanyard.on, THICKNESS[d.finish]);
      this.front!.mesh.geometry = g.front;
      this.back!.mesh.geometry = g.back;
      this.edge!.geometry = g.edge;
    }
    if (!refinish && (o!.edge !== d.edge || o!.stock !== d.stock)) {
      this.edge!.material.dispose();
      this.edge!.material = edgeMaterial(d);
    }
    this.d = d;
  }

  /** Whether a hook sits in the slot, casting its shadow. */
  hooked(on: boolean) { for (const side of [this.front!, this.back!]) side.mat.uniformsRef.uHook.value = on ? 1 : 0; }

  private rebuild(d: CardDesign) {
    const cm = cardCm(d.landscape);
    const g = cardGeometry(d.landscape, d.shape, d.corner, d.lanyard.on, THICKNESS[d.finish]);
    const side = (p: FrontPainter | BackPainter, geo: BufferGeometry, old: Side | null): Side => {
      const color = old?.color ?? plate(p.press.color.canvas, true);
      const surf = old?.surf ?? plate(p.press.surf.canvas, false);
      color.needsUpdate = surf.needsUpdate = true;
      const el = p.press.color.canvas;
      const mat = faceMaterial(d.finish, color, surf, cm, { w: el.width, h: el.height });
      const mesh = old?.mesh ?? new Mesh(geo, mat);
      old?.mat.normalMap?.dispose();
      old?.mat.dispose();
      mesh.material = mat;
      if (!old) this.root.add(mesh);
      return { color, surf, mat, mesh };
    };
    this.front = side(this.frontP!, g.front, this.front);
    this.back = side(this.backP!, g.back, this.back);
    if (this.edge) {
      this.edge.material.dispose();
      this.edge.material = edgeMaterial(d);
    } else {
      this.edge = new Mesh(g.edge, edgeMaterial(d));
      this.root.add(this.edge);
    }
  }

  private release() {
    for (const s of [this.front, this.back]) {
      if (!s) continue;
      this.root.remove(s.mesh);
      s.color.dispose();
      s.surf.dispose();
      s.mat.normalMap?.dispose();
      s.mat.dispose();
    }
    if (this.edge) {
      this.root.remove(this.edge);
      this.edge.material.dispose();
    }
    this.frontP?.press.dispose();
    this.backP?.press.dispose();
    this.front = this.back = null;
    this.edge = null;
  }

  dispose() {
    this.release();
    this.root.removeFromParent();
    this.d = null;
  }
}
