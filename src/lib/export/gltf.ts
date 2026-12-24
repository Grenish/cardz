import { Quaternion, Vector3 } from "three";
import type { Picture } from "./bake";
import type { Model, Stuff } from "./model";

type Json = Record<string, unknown>;
const pad = (n: number) => (4 - (n % 4)) % 4;

/** glTF 2.0. As one `.glb`, or as a `.gltf` with its data and pictures beside it. */
export async function writeGltf(model: Model, single: boolean): Promise<Map<string, Blob>> {
  const files = new Map<string, Blob>(), chunks: BlobPart[] = [], views: Json[] = [], accessors: Json[] = [];
  let size = 0;
  const view = (data: Blob | ArrayBufferView, target?: number) => {
    const bytes = data instanceof Blob ? data.size : data.byteLength;
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes, ...(target && { target }) });
    chunks.push(data as BlobPart);
    if (pad(bytes)) chunks.push(new Uint8Array(pad(bytes)));
    size += bytes + pad(bytes);
    return views.length - 1;
  };
  const accessor = (data: Float32Array | Uint32Array, type: "SCALAR" | "VEC2" | "VEC3", bounds = false) => {
    const per = type === "SCALAR" ? 1 : type === "VEC2" ? 2 : 3, count = data.length / per, float = data instanceof Float32Array;
    const small = !float && count > 0 && data.reduce((a, b) => Math.max(a, b), 0) < 65535;
    const a: Json = { bufferView: view(small ? new Uint16Array(data) : data, float ? 34962 : 34963), componentType: float ? 5126 : small ? 5123 : 5125, count, type };
    if (bounds) {
      const min = Array(per).fill(Infinity), max = Array(per).fill(-Infinity);
      data.forEach((v, i) => { min[i % per] = Math.min(min[i % per], v); max[i % per] = Math.max(max[i % per], v); });
      Object.assign(a, { min, max });
    }
    accessors.push(a);
    return accessors.length - 1;
  };

  const images: Json[] = [], textures: Json[] = [], used = new Set<string>();
  const texture = (p: Picture, name: string) => {
    const mimeType = p.ext === "png" ? "image/png" : "image/jpeg", file = `textures/${name}.${p.ext}`;
    if (single) images.push({ name, mimeType, bufferView: view(p.blob) });
    else { images.push({ name, uri: file }); files.set(file, p.blob); }
    textures.push({ sampler: 0, source: images.length - 1, name });
    return { index: textures.length - 1 };
  };
  const slug = (s: string) => s.toLowerCase().replace(/ /g, "-");

  const stuffs: Stuff[] = [], materials: Json[] = [];
  const material = (m: Stuff) => {
    const known = stuffs.indexOf(m);
    if (known >= 0) return known;
    const ext: Json = {}, k = m.skin, pbr: Json = { baseColorFactor: [...m.color, m.opacity], roughnessFactor: m.rough, metallicFactor: m.metal };
    if (k) pbr.baseColorTexture = texture(k.color, `${slug(m.name)}-color`);
    if (k?.surface) pbr.metallicRoughnessTexture = texture(k.surface, `${slug(m.name)}-surface`);
    if (m.coat) ext.KHR_materials_clearcoat = { clearcoatFactor: m.coat.amount, clearcoatRoughnessFactor: m.coat.rough };
    if (m.sheen) ext.KHR_materials_sheen = { sheenColorFactor: m.sheen.color, sheenRoughnessFactor: m.sheen.rough };
    if (m.specular !== undefined) ext.KHR_materials_specular = { specularFactor: m.specular };
    if (m.ior) ext.KHR_materials_ior = { ior: m.ior };
    if (m.brushed) ext.KHR_materials_anisotropy = { anisotropyStrength: m.brushed };
    if (m.film) ext.KHR_materials_iridescence = { iridescenceFactor: 1, iridescenceIor: m.film.ior, iridescenceThicknessMinimum: m.film.thickness, iridescenceThicknessMaximum: m.film.thickness };
    Object.keys(ext).forEach((e) => used.add(e));
    stuffs.push(m);
    materials.push({
      name: m.name, pbrMetallicRoughness: pbr, ...(k && { normalTexture: texture(k.normal, `${slug(m.name)}-normal`) }),
      ...(m.seeThrough && { alphaMode: "BLEND" }), ...(Object.keys(ext).length && { extensions: ext }),
    });
    return materials.length - 1;
  };

  const meshes: Json[] = [], nodes: Json[] = [], p = new Vector3(), q = new Quaternion(), s = new Vector3();
  for (const part of model.parts) {
    const primitives = part.pieces.map((x) => {
      const attributes: Json = { POSITION: accessor(x.pos, "VEC3", true), NORMAL: accessor(x.nor, "VEC3") };
      // Pictures are stored the right way up, and here they are measured from the top.
      if (x.uv) attributes.TEXCOORD_0 = accessor(x.uv.map((v, i) => (i % 2 ? 1 - v : v)), "VEC2");
      return { attributes, indices: accessor(x.idx, "SCALAR"), material: material(x.stuff) };
    });
    meshes.push({ name: part.name, primitives });
    part.matrix.decompose(p, q, s);
    nodes.push({ name: part.name, mesh: meshes.length - 1, translation: p.toArray(), rotation: q.normalize().toArray() });
  }
  // Metres, so the card comes in at its true size.
  nodes.push({ name: model.name, scale: [0.01, 0.01, 0.01], children: nodes.map((_, i) => i) });

  const json = {
    asset: { version: "2.0", generator: "Cardz" }, scene: 0, scenes: [{ name: model.name, nodes: [nodes.length - 1] }], nodes, meshes, materials, textures, images,
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], accessors, bufferViews: views,
    buffers: [{ byteLength: size, ...(!single && { uri: "card.bin" }) }], ...(used.size && { extensionsUsed: [...used] }),
  };
  if (!single) {
    files.set("card.gltf", new Blob([JSON.stringify(json, null, 2)]));
    files.set("card.bin", new Blob(chunks));
    return files;
  }
  const text = new TextEncoder().encode(JSON.stringify(json)), gap = pad(text.length);
  const head = new Uint32Array([0x46546c67, 2, 12 + 8 + text.length + gap + 8 + size, text.length + gap, 0x4e4f534a]);
  files.set("card.glb", new Blob([head, text, " ".repeat(gap), new Uint32Array([size, 0x004e4942]), ...chunks], { type: "model/gltf-binary" }));
  return files;
}
