import { zip, type AsyncZippable } from "three/examples/jsm/libs/fflate.module.js";
import { faceSize, type CardDesign } from "@/lib/card/design";
import { BackPainter, FrontPainter, prepare } from "@/lib/card/paint";
import { breathe } from "./bake";
import { writeGltf } from "./gltf";
import { buildModel } from "./model";
import { writeObj } from "./obj";
import { buildSolid, write3mf, writeStl } from "./solid";

export const FORMATS = ["glb", "gltf", "obj", "stl", "3mf"] as const;
export type Format = (typeof FORMATS)[number];
export const forPrinting = (f: Format) => f === "stl" || f === "3mf";

export type ExportOptions = {
  format: Format;
  /** 3D models: bring the strap, ring and hook along. */
  lanyard: boolean;
  /** 3D models: longer side of the card's pictures, in pixels. */
  detail: 2048 | 4096;
  /** Printing: raise the back as well, instead of leaving it flat for the print bed. */
  bothSides: boolean;
};

async function pack(files: Map<string, Blob>, type: string): Promise<Blob> {
  const tree: AsyncZippable = {};
  // Pictures are compressed already.
  for (const [path, blob] of files) tree[path] = [new Uint8Array(await blob.arrayBuffer()), { level: /\.(png|jpg)$/.test(path) ? 0 : 6 }];
  const out = await new Promise<Uint8Array>((ok, no) => zip(tree, (e, data) => (e ? no(e) : ok(data))));
  return new Blob([out as BlobPart], { type });
}

/** The sides as plain opaque pictures, for a printer that only knows colour. */
async function pictures(d: CardDesign) {
  const { w, h } = faceSize(d), short = Math.floor((2048 * Math.min(w, h)) / Math.max(w, h));
  const shoot = async (p: FrontPainter | BackPainter) => {
    p.paint(d);
    const el = document.createElement("canvas"), src = p.press.color.canvas, c = el.getContext("2d")!;
    el.width = src.width;
    el.height = src.height;
    c.fillStyle = d.stock;
    c.fillRect(0, 0, el.width, el.height);
    c.drawImage(src, 0, 0);
    p.press.dispose();
    await breathe();
    return new Promise<Blob>((ok, no) => el.toBlob((b) => (b ? ok(b) : no(new Error("This device ran out of memory."))), "image/png"));
  };
  return { front: await shoot(new FrontPainter(d, short)), back: await shoot(new BackPainter(d, short)) };
}

/** Make the file. `stage` hears what is happening, in words fit to show. */
export async function exportCard(d: CardDesign, o: ExportOptions, stage: (s: string) => void): Promise<{ blob: Blob; file: string }> {
  await prepare(d);
  const title = (d.fields.name || d.fields.company || d.fields.initials).trim() || "Cardz";
  const slug = title.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "card";
  if (forPrinting(o.format)) {
    const solid = await buildSolid(d, { bothSides: o.bothSides, stage });
    stage("Saving");
    await breathe();
    if (o.format === "stl") return { blob: writeStl(solid), file: `${slug}-card.stl` };
    return { blob: await pack(write3mf(solid, d, title, await pictures(d)), "model/3mf"), file: `${slug}-card.3mf` };
  }
  const model = await buildModel(d, { long: o.detail, lanyard: o.lanyard, split: o.format === "obj", name: title, stage });
  stage("Saving");
  await breathe();
  if (o.format === "glb") return { blob: (await writeGltf(model, true)).get("card.glb")!, file: `${slug}-card.glb` };
  const files = o.format === "gltf" ? await writeGltf(model, false) : writeObj(model);
  return { blob: await pack(files, "application/zip"), file: `${slug}-card-${o.format}.zip` };
}
