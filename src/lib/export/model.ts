import {
  Color, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material, type MeshPhysicalMaterial,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LABELS, STRAP_CM, type CardDesign } from "@/lib/card/design";
import { BackPainter, FrontPainter } from "@/lib/card/paint";
import { paintStrap, paintTab } from "@/lib/card/paint/strap";
import { cardCm, cardGeometry } from "@/lib/gl/geometry";
import { Lanyard } from "@/lib/gl/lanyard";
import { StrapGeometry, TAB_H, tabLength } from "@/lib/gl/lanyard-geometry";
import { edgeMaterial, LOOKS, THICKNESS } from "@/lib/gl/material";
import { CardSim } from "@/lib/gl/sim";
import { bakeCloth, bakeFace, breathe, type Skin } from "./bake";

/** What a surface is made of, in terms every 3D program shares. Colours are linear. */
export type Stuff = {
  name: string;
  color: [number, number, number];
  opacity: number;
  rough: number;
  metal: number;
  skin?: Skin;
  seeThrough?: boolean;
  coat?: { amount: number; rough: number };
  sheen?: { color: [number, number, number]; rough: number };
  specular?: number;
  ior?: number;
  brushed?: number;
  film?: { ior: number; thickness: number };
};
/** `uv` runs up from the bottom left, as in the app. */
export type Piece = { pos: Float32Array; nor: Float32Array; uv: Float32Array | null; idx: Uint32Array; stuff: Stuff };
export type Part = { name: string; matrix: Matrix4; pieces: Piece[] };
/** Everything in centimetres. */
export type Model = { name: string; parts: Part[] };

const triple = (c: Color): [number, number, number] => [c.r, c.g, c.b];

function piece(g: BufferGeometry, stuff: Stuff, mapUv?: (u: number, v: number) => [number, number]): Piece {
  const src = g.index ? g : mergeVertices(g, 1e-5), uv = stuff.skin ? new Float32Array(src.attributes.uv.array) : null;
  const nor = new Float32Array(src.attributes.normal.array);
  // Close enough is fine for a shader, but files are held to exact lengths.
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  if (uv && mapUv) for (let i = 0; i < uv.length; i += 2) [uv[i], uv[i + 1]] = mapUv(uv[i], uv[i + 1]);
  return {
    pos: new Float32Array(src.attributes.position.array), nor, uv,
    idx: new Uint32Array(src.index!.array), stuff,
  };
}

/** Read a finished three.js material. */
function plain(name: string, m: Material): Stuff {
  const p = m as MeshPhysicalMaterial;
  return {
    name, color: triple(p.color), opacity: p.transparent ? p.opacity : 1, rough: p.roughness, metal: p.metalness, seeThrough: p.transparent,
    ...(p.clearcoat && { coat: { amount: p.clearcoat, rough: p.clearcoatRoughness } }),
    ...(p.iridescence && { film: { ior: p.iridescenceIOR, thickness: p.iridescenceThicknessMaximum } }),
  };
}

function face(name: string, d: CardDesign, skin: Skin): Stuff {
  const { params: p } = LOOKS[d.finish];
  return {
    name, skin, color: [1, 1, 1], opacity: 1, rough: p.roughness ?? 1, metal: 1, seeThrough: d.finish === "acrylic",
    ...(p.clearcoat && { coat: { amount: p.clearcoat, rough: p.clearcoatRoughness ?? 0 } }),
    ...(p.sheen && { sheen: { color: triple((p.sheenColor as Color).clone().multiplyScalar(p.sheen)), rough: p.sheenRoughness ?? 1 } }),
    ...(p.specularIntensity !== undefined && { specular: p.specularIntensity }),
    ...(p.ior && { ior: p.ior }),
    ...(p.anisotropy && { brushed: p.anisotropy }),
  };
}

/** Carry both ends of the strap up and over, so the lanyard is a whole loop rather than two loose tails. */
function closeLoop(strands: Float32Array[], sides: Float32Array[]) {
  const EXTRA = 16, over = 13;
  return strands.map((line, s) => {
    const n = line.length / 3, pos = new Float32Array((n + EXTRA) * 3), dir = new Float32Array((n + EXTRA) * 3);
    pos.set(line);
    dir.set(sides[s]);
    const end = new Vector3().fromArray(line, line.length - 3), from = end.clone().sub(new Vector3().fromArray(line, line.length - 6)).normalize();
    const top = new Vector3(0, end.y + over, 0), hand = Math.sign(end.x) || 1;
    const a = end.clone().addScaledVector(from, over * 0.62), b = top.clone().add(new Vector3(hand * over * 0.52, 0, 0));
    const at = (t: number) => {
      const u = 1 - t;
      return new Vector3().addScaledVector(end, u * u * u).addScaledVector(a, 3 * u * u * t).addScaledVector(b, 3 * u * t * t).addScaledVector(top, t * t * t);
    };
    // Evenly spaced, so the print doesn't stretch.
    const fine = Array.from({ length: 401 }, (_, i) => at(i / 400)), run = [0];
    for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + fine[i].distanceTo(fine[i - 1]));
    const side = new Vector3().fromArray(sides[s], line.length - 3), tangent = from.clone(), roll = new Quaternion(), goal = new Vector3();
    const facing = Math.sign(side.z) || 1;
    for (let i = 1, k = 0; i <= EXTRA; i++) {
      const want = (run[400] * i) / EXTRA;
      while (k < 399 && run[k + 1] < want) k++;
      fine[k].clone().lerp(fine[k + 1], (want - run[k]) / (run[k + 1] - run[k])).toArray(pos, (n + i - 1) * 3);
      const next = i === EXTRA ? new Vector3(-hand, 0, 0) : fine[Math.min(400, k + 2)].clone().sub(fine[Math.max(0, k - 1)]).normalize();
      side.applyQuaternion(roll.setFromUnitVectors(tangent, next));
      tangent.copy(next);
      // It lies flat against the neck by the time it gets there.
      goal.set(0, 0, facing).addScaledVector(next, -facing * next.z).normalize();
      const t = i / EXTRA;
      side.clone().lerp(goal, t * t * (3 - 2 * t)).normalize().toArray(dir, (n + i - 1) * 3);
    }
    return { pos, dir };
  });
}

async function lanyard(d: CardDesign, w: number, h: number): Promise<Part[]> {
  const l = d.lanyard, wide = STRAP_CM[l.width];
  const sim = new CardSim("hang", w, h);
  sim.setSize(w, h, d.finish, THICKNESS[d.finish], wide);
  sim.rest();
  for (let i = 0; i < 900 && sim.step(1 / 60); i++);
  const now = sim.shown, ends = closeLoop(now.strands, now.sides);
  const strap = new StrapGeometry(ends[0].pos.length / 3, wide, l.join);
  strap.update([ends[0].pos, ends[1].pos], now.frame, [ends[0].dir, ends[1].dir]);

  const kit = new Lanyard(64);
  kit.update(d);
  kit.place(now.frame, now.ball, now.slot, new Vector3(1, 0, 0).applyQuaternion(now.quat));
  kit.root.updateMatrixWorld(true);

  const el = document.createElement("canvas"), end = document.createElement("canvas"), cloth = { color: [1, 1, 1] as [number, number, number], opacity: 1, rough: 0.6, metal: 0 };
  const sheen = { color: triple(new Color(l.color).lerp(new Color("#ffffff"), 0.4).multiplyScalar(0.55)), rough: 0.36 };
  const cm = paintStrap(el, l, l.text || d.fields.company || d.fields.name || "Cardz", 512);
  const web: Stuff = { ...cloth, name: "Strap", sheen, skin: await bakeCloth(el, cm, wide) };
  const metal = plain("Metal", kit.ring.material as Material), still = new Matrix4(), parts: Part[] = [];
  parts.push({ name: "Strap", matrix: still, pieces: [piece(strap, web, (u, v) => [u / cm, v])] });
  if (l.join === "stitched") {
    const long = tabLength();
    paintTab(end, l, long, TAB_H, 512);
    parts.push({ name: "Sewn end", matrix: kit.join.matrixWorld.clone(), pieces: [piece(kit.join.geometry, { ...web, name: "Sewn end", skin: await bakeCloth(end, long, wide) })] });
  } else parts.push({ name: "Crimp", matrix: kit.join.matrixWorld.clone(), pieces: [piece(kit.join.geometry, metal)] });
  parts.push({ name: "Ring", matrix: kit.ring.matrixWorld.clone(), pieces: [piece(kit.ring.geometry, metal)] });
  parts.push({ name: LABELS.hook[l.hook], matrix: kit.hook.matrixWorld.clone(), pieces: [piece(kit.hook.geometry, metal)] });
  strap.dispose();
  kit.dispose();
  return parts;
}

/** The finished card, its lanyard, and every picture it needs. `long` is the longer side of the card's pictures, in pixels. */
export async function buildModel(d: CardDesign, o: { long: number; lanyard: boolean; split: boolean; name: string; stage: (s: string) => void }): Promise<Model> {
  const cm = cardCm(d.landscape), short = Math.floor((o.long * Math.min(cm.w, cm.h)) / Math.max(cm.w, cm.h));
  const g = cardGeometry(d.landscape, d.shape, d.corner, d.lanyard.on, THICKNESS[d.finish]);
  o.stage("Painting the front");
  await breathe();
  const front = new FrontPainter(d, short);
  front.paint(d);
  const a = await bakeFace(front.press, d, cm, o.split);
  front.press.dispose();
  o.stage("Painting the back");
  await breathe();
  const back = new BackPainter(d, short);
  back.paint(d);
  const b = await bakeFace(back.press, d, cm, o.split);
  back.press.dispose();
  o.stage("Building the model");
  await breathe();
  const card: Part = {
    name: "Card", matrix: new Matrix4(),
    pieces: [piece(g.front, face("Card front", d, a)), piece(g.back, face("Card back", d, b)), piece(g.edge, plain("Card edge", edgeMaterial(d)))],
  };
  const hang = o.lanyard && d.lanyard.on ? await lanyard(d, cm.w, cm.h) : [];
  return { name: o.name, parts: [card, ...hang] };
}
