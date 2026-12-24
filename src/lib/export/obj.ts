import { Color, Matrix3, Vector3 } from "three";
import type { Picture } from "./bake";
import type { Model, Stuff } from "./model";

const f = (v: number) => (Math.round(v * 1e5) / 1e5).toString();
const id = (s: string) => s.replace(/ /g, "_");

/** Wavefront OBJ, with the metal and roughness settings most programs have since added to its materials. */
export function writeObj(model: Model): Map<string, Blob> {
  const files = new Map<string, Blob>(), mtl: string[] = ["# Cardz"], out: string[] = ["# Cardz", "# Measured in centimetres", "mtllib card.mtl"], done = new Set<Stuff>();
  const save = (p: Picture, m: Stuff, what: string) => {
    const file = `textures/${id(m.name).toLowerCase()}_${what}.${p.ext}`;
    files.set(file, p.blob);
    return file;
  };
  const material = (m: Stuff) => {
    if (done.has(m)) return;
    done.add(m);
    const k = m.skin, c = new Color(...m.color).getRGB({ r: 0, g: 0, b: 0 }, "srgb");
    mtl.push("", `newmtl ${id(m.name)}`, `Kd ${f(c.r)} ${f(c.g)} ${f(c.b)}`, "Ka 0 0 0", `Ks ${m.metal > 0.5 && !k ? `${f(c.r)} ${f(c.g)} ${f(c.b)}` : "0.5 0.5 0.5"}`,
      `Ns ${f(Math.max(2, (1 - Math.min(1, m.rough)) ** 2 * 1000))}`, `d ${f(m.opacity)}`, "illum 2", `Pr ${f(m.rough)}`, `Pm ${f(k && !k.metal ? 0 : m.metal)}`);
    if (m.coat) mtl.push(`Pc ${f(m.coat.amount)}`, `Pcr ${f(m.coat.rough)}`);
    if (!k) return;
    mtl.push(`map_Kd ${save(k.color, m, "color")}`);
    if (k.rough) mtl.push(`map_Pr ${save(k.rough, m, "roughness")}`);
    if (k.metal) mtl.push(`map_Pm ${save(k.metal, m, "metalness")}`);
    if (k.alpha) mtl.push(`map_d ${save(k.alpha, m, "alpha")}`);
    // Not `map_Bump` as well: Blender reads that as a colour picture, and every surface comes out tilted and dark.
    mtl.push(`norm ${save(k.normal, m, "normal")}`);
  };

  let v = 1, vt = 1;
  const p = new Vector3(), turn = new Matrix3();
  for (const part of model.parts) {
    out.push(`o ${id(part.name)}`);
    turn.getNormalMatrix(part.matrix);
    for (const x of part.pieces) {
      material(x.stuff);
      for (let i = 0; i < x.pos.length; i += 3) { p.fromArray(x.pos, i).applyMatrix4(part.matrix); out.push(`v ${f(p.x)} ${f(p.y)} ${f(p.z)}`); }
      for (let i = 0; i < x.nor.length; i += 3) { p.fromArray(x.nor, i).applyMatrix3(turn).normalize(); out.push(`vn ${f(p.x)} ${f(p.y)} ${f(p.z)}`); }
      if (x.uv) for (let i = 0; i < x.uv.length; i += 2) out.push(`vt ${f(x.uv[i])} ${f(x.uv[i + 1])}`);
      out.push(`usemtl ${id(x.stuff.name)}`, "s 1");
      const at = (i: number) => (x.uv ? `${v + i}/${vt + i}/${v + i}` : `${v + i}//${v + i}`);
      for (let i = 0; i < x.idx.length; i += 3) out.push(`f ${at(x.idx[i])} ${at(x.idx[i + 1])} ${at(x.idx[i + 2])}`);
      v += x.pos.length / 3;
      if (x.uv) vt += x.uv.length / 2;
    }
  }
  files.set("card.obj", new Blob([out.join("\n"), "\n"]));
  files.set("card.mtl", new Blob([mtl.join("\n"), "\n"]));
  return files;
}
