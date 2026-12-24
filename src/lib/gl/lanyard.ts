import {
  CanvasTexture, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, Vector2, Vector3,
  type BufferGeometry, type Object3D, type Texture,
} from "three";
import { mix, STRAP_CM, type CardDesign, type Finish, type Metal } from "@/lib/card/design";
import { paintStrap, paintTab } from "@/lib/card/paint/strap";
import { crimpGeometry, hookGeometry, ringGeometry, TAB_H, tabGeometry, tabLength, type Frame, type Sheet, type StrapGeometry } from "./lanyard-geometry";
import { THICKNESS } from "./material";
import { WALL } from "./physics";
import type { CardSim } from "./sim";
import { grainAt } from "./textures";

const METALS: Record<Metal, () => MeshStandardMaterial> = {
  steel: () => new MeshStandardMaterial({ color: "#d6d9dd", metalness: 1, roughness: 0.17 }),
  black: () => new MeshStandardMaterial({ color: "#5c5f66", metalness: 1, roughness: 0.27 }),
  brass: () => new MeshStandardMaterial({ color: "#e3b964", metalness: 1, roughness: 0.18 }),
  copper: () => new MeshStandardMaterial({ color: "#e39a78", metalness: 1, roughness: 0.2 }),
  rose: () => new MeshStandardMaterial({ color: "#eebcae", metalness: 1, roughness: 0.18 }),
  // Dyed through the oxide, as on climbing gear.
  red: () => new MeshStandardMaterial({ color: "#d3222f", metalness: 1, roughness: 0.25 }),
  blue: () => new MeshStandardMaterial({ color: "#2467dd", metalness: 1, roughness: 0.25 }),
  slick: () => new MeshPhysicalMaterial({ color: "#8f8d9c", metalness: 1, roughness: 0.15, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 420, iridescenceThicknessMaximum: 420 }),
  // Powder coat rather than plating.
  white: () => new MeshPhysicalMaterial({ color: "#d4d7da", metalness: 0, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
};
const metals = new Map<Metal, MeshStandardMaterial>();
function metalMaterial(m: Metal) {
  let mat = metals.get(m);
  if (!mat) metals.set(m, (mat = METALS[m]()));
  return mat;
}

/** Weave tiles per centimetre: sixteen threads each. */
const WEAVE = 1.3;

/** Webbing: threads shade the gaps between them, and the geometry supplies soft contact shadows. */
function cloth() {
  const m = new MeshPhysicalMaterial({ roughness: 0.6, sheen: 0.55, sheenRoughness: 0.36, anisotropy: 0.45, normalScale: new Vector2(0.85, 0.85) });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aShade;\nvarying float vShade;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = aShade;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vShade;")
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= mix(.62, 1.1, texture2D(normalMap, vNormalMapUv).a);")
      .replace("#include <opaque_fragment>", "outgoingLight *= vShade;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "cloth";
  return m;
}

/** Cloth with its own canvas, repainted only when what it shows changes. */
class Print {
  readonly material = cloth();
  readonly canvas = document.createElement("canvas");
  private size = "";

  /** Call after painting. `along` and `across` say how much cloth the UVs' unit square covers, in centimetres. */
  show(cm: number, along: number, across: number, tint: string) {
    const m = this.material, size = `${this.canvas.width}x${this.canvas.height}`;
    if (!m.map || size !== this.size) {
      // A canvas that changed size needs a new texture: immutable storage can't be resized.
      const fresh = !m.map;
      m.map?.dispose();
      const t = new CanvasTexture(this.canvas);
      t.colorSpace = SRGBColorSpace;
      t.wrapS = RepeatWrapping;
      t.anisotropy = 8;
      m.map = t;
      this.size = size;
      if (fresh) m.needsUpdate = true;
    }
    m.map.repeat.set(along / cm, 1);
    m.map.needsUpdate = true;
    const n: Texture = (m.normalMap ??= grainAt("webbing", 1, 1));
    n.repeat.set(along * WEAVE, across * WEAVE);
    m.sheenColor.set(mix(tint, "#ffffff", 0.4));
  }
  dispose() {
    this.material.map?.dispose();
    this.material.normalMap?.dispose();
    this.material.dispose();
  }
}

/** The whole lanyard as meshes: strap, the join that closes it, ring and hook. */
export class Lanyard {
  readonly root = new Group();
  readonly strap: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  /** Sewn tab or metal crimp. */
  readonly join: Mesh;
  readonly ring: Mesh;
  readonly hook: Mesh;
  private web = new Print();
  private tab = new Print();
  private shown = { web: "", tab: "" };

  /** `across` is the strap's texture resolution, in pixels. */
  constructor(private across: number) {
    const metal = metalMaterial("steel");
    this.strap = new Mesh<BufferGeometry, MeshPhysicalMaterial>(undefined, this.web.material);
    this.strap.frustumCulled = false;
    this.join = new Mesh(undefined, metal);
    this.ring = new Mesh(undefined, metal);
    this.hook = new Mesh(undefined, metal);
    this.root.add(this.strap, this.join, this.ring, this.hook);
  }

  /** Everything but the strap's geometry, which the caller owns. */
  update(d: CardDesign) {
    const l = d.lanyard, wide = STRAP_CM[l.width];
    const text = l.text || d.fields.company || d.fields.name || "Cardz";
    const look = [l.color, l.color2, l.pattern, l.width].join("|");
    const web = look + (l.pattern === "text" ? text : "");
    if (web !== this.shown.web) {
      this.shown.web = web;
      this.web.show(paintStrap(this.web.canvas, l, text, this.across), 1, wide, l.color);
    }
    const sewn = l.join === "stitched";
    if (sewn && look !== this.shown.tab) {
      this.shown.tab = look;
      const long = tabLength();
      paintTab(this.tab.canvas, l, long, TAB_H, this.across);
      this.tab.show(long, long, wide, l.color);
    }
    const metal = metalMaterial(l.metal);
    this.join.geometry = sewn ? tabGeometry(l.width) : crimpGeometry(l.width);
    this.join.material = sewn ? this.tab.material : metal;
    this.ring.geometry = ringGeometry(l.width);
    this.hook.geometry = hookGeometry(l.hook);
    this.ring.material = this.hook.material = metal;
  }

  /**
   * Hang the solid parts. `swivel` is the ball the hook turns on, `slot` where
   * its wire rests in the card, and `across` the card's own horizontal.
   */
  place(f: Frame, swivel: Vector3, slot: Vector3, across: Vector3) {
    this.join.position.copy(f.joint);
    face(this.join.quaternion, f.up, f.side);
    this.ring.position.copy(f.joint);
    face(this.ring.quaternion, y.copy(f.joint).sub(swivel), f.side);
    this.hook.position.copy(swivel);
    face(this.hook.quaternion, y.copy(swivel).sub(slot), across);
  }

  dispose() {
    this.web.dispose();
    this.tab.dispose();
    this.root.removeFromParent();
  }
}

const sheet: Sheet = { at: new Vector3(), right: new Vector3(), up: new Vector3(), normal: new Vector3(), depth: 0, wall: WALL, w: 0, h: 0 };
/** Put a card and its lanyard where the simulation has them. */
export function hang(sim: CardSim, card: Object3D, finish: Finish, strap: StrapGeometry | null, lanyard: Lanyard) {
  const now = sim.shown;
  card.position.copy(now.pos);
  card.quaternion.copy(now.quat);
  card.updateMatrixWorld();
  if (sim.mode !== "hang") return;
  sheet.at.copy(now.pos);
  sheet.w = sim.w;
  sheet.h = sim.h;
  card.matrixWorld.extractBasis(sheet.right, sheet.up, sheet.normal);
  sheet.depth = THICKNESS[finish] / 2;
  strap!.update(now.strands, now.frame, now.sides, sheet);
  lanyard.place(now.frame, now.ball, now.slot, sheet.right);
}

/** Turn local Y to `up`, and local X as near `side` as that allows. */
function face(q: Quaternion, up: Vector3, side: Vector3) {
  y.copy(up).normalize();
  x.copy(side).addScaledVector(y, -side.dot(y));
  if (x.lengthSq() < 1e-4) return;
  z.crossVectors(x.normalize(), y);
  q.setFromRotationMatrix(m.makeBasis(x, y, z));
}
const x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4();
