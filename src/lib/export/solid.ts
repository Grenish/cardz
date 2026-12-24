import { mix, type CardDesign, type Finish } from "@/lib/card/design";
import { BITE_CM, cornerCm, outline } from "@/lib/card/outline";
import { BackPainter, FrontPainter } from "@/lib/card/paint";
import { layStock } from "@/lib/card/paint/finish";
import { FLAT, Press } from "@/lib/card/paint/press";
import { cardCm, SLOT } from "@/lib/gl/geometry";
import { paintedEdge } from "@/lib/gl/material";
import { breathe } from "./bake";

/**
 * The card as one sealed solid a 3D printer can make, in millimetres.
 *
 * A printer has no ink, so whatever contrasts with the card is made to stand up from it:
 * the darker the mark, the higher it rises. White lettering on a coloured panel ends up
 * sunk into the raised panel. Stickers, tape and foil keep the height they already have.
 */
export type Solid = {
  /** x, y, z per point. Front points come first, then back, then the two rims. */
  pos: Float32Array;
  tri: Uint32Array;
  /** How many triangles belong to the front and to the back; the rest are the edge. */
  front: number;
  back: number;
  size: { w: number; h: number; t: number };
};

/** Thick enough to survive being sunk into from both sides. */
const BODY = 2;
const TALLEST = 1.1, DEEPEST = 0.55;
/** Pixels per millimetre the artwork is read at. */
const PPMM = 20;

const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** How different two colours look, from 0 to about 1 for black against white. */
function apart(p: Uint8ClampedArray, q: Uint8ClampedArray, i: number, j = i) {
  if (p[i] === q[j] && p[i + 1] === q[j + 1] && p[i + 2] === q[j + 2] && p[i + 3] === q[j + 3]) return 0;
  const lab = (d: Uint8ClampedArray, i: number, out: number[]) => {
    // Bare acrylic is see-through; read it as a mid tint.
    const a = d[i + 3] / 255, r = lin[d[i]] * a + 0.45 * (1 - a), g = lin[d[i + 1]] * a + 0.45 * (1 - a), b = lin[d[i + 2]] * a + 0.45 * (1 - a);
    const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    out[0] = 0.2105 * l + 0.7936 * m - 0.0041 * s; out[1] = 1.978 * l - 2.4286 * m + 0.4506 * s; out[2] = 0.0259 * l + 0.7828 * m - 0.8087 * s;
  };
  lab(p, i, A); lab(q, j, B);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}
const A = [0, 0, 0], B = [0, 0, 0];

/** Height of every pixel of one side, in millimetres above the bare card. */
function relief(p: Press, bare: Press, grainy: boolean): Float32Array {
  const W = p.color.canvas.width, H = p.color.canvas.height;
  const ink = p.color.getImageData(0, 0, W, H).data, stock = bare.color.getImageData(0, 0, W, H).data, surf = p.surf.getImageData(0, 0, W, H).data;
  const out = new Float32Array(W * H), mean = new Uint8ClampedArray(4);
  if (grainy) {
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < stock.length; i += 4 * 97) for (let j = 0; j < 4; j++) sum[j] += stock[i + j];
    mean.set(sum.map((v) => v / Math.ceil(stock.length / (4 * 97))));
  }
  for (let k = 0, i = 0; k < out.length; k++, i += 4) {
    let d = apart(ink, stock, i);
    // Solid ink over wood or stone has to come out level, not carry the veins underneath it.
    if (grainy && d > 0.02) d = apart(ink, mean, i, 0) * Math.min(1, (d - 0.02) / 0.05);
    d = Math.max(0, d - 0.035);
    const lift = surf[i] - FLAT;
    // Pressed and engraved marks go down instead of up.
    const sunk = Math.max(0, Math.min(1, (-lift - 6) / 8));
    const colour = 0.85 * d ** 0.85;
    out[k] = Math.max(-DEEPEST, Math.min(TALLEST, colour * (1 - sunk) - (0.15 + colour * 0.5) * sunk + (Math.abs(lift) > 6 ? lift / 105 : 0)));
  }
  return out;
}

/** Signed distance from a point to the card's outline and slot: positive inside the material. */
function inside(d: CardDesign, w: number, h: number) {
  const rim = outline(w, h, d.shape, cornerCm(d.corner) * 10, BITE_CM * 10, 0, 40).filter((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6; });
  const r = (SLOT.h / 2) * 10, reach = (SLOT.w / 2) * 10 - r, cy = h / 2 - SLOT.fromTop * 10;
  return (x: number, y: number) => {
    let near = Infinity, within = false;
    // Far from every edge there is nothing to work out: no corner or notch reaches this deep.
    const deep = Math.min(w / 2 - Math.abs(x), h / 2 - Math.abs(y));
    if (deep > 9.2) { near = deep; within = true; } else {
      for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) {
        const a = rim[i], b = rim[j], dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        near = Math.min(near, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
        if (a.y > y !== b.y > y && x < (dx * (y - a.y)) / dy + a.x) within = !within;
      }
    }
    const body = within ? near : -near;
    if (!d.lanyard.on) return body;
    return Math.min(body, Math.hypot(Math.max(0, Math.abs(x) - reach), y - cy) - r);
  };
}

/** Points and triangles, growing as needed. */
class Mesh {
  pos = new Float32Array(3 << 16);
  tri = new Uint32Array(3 << 17);
  points = 0;
  tris = 0;
  point(x: number, y: number, z: number) {
    if (this.points * 3 + 3 > this.pos.length) { const n = new Float32Array(this.pos.length * 2); n.set(this.pos); this.pos = n; }
    this.pos.set([x, y, z], this.points * 3);
    return this.points++;
  }
  face(a: number, b: number, c: number) {
    if (this.tris * 3 + 3 > this.tri.length) { const n = new Uint32Array(this.tri.length * 2); n.set(this.tri); this.tri = n; }
    const o = this.tris++ * 3;
    this.tri[o] = a; this.tri[o + 1] = b; this.tri[o + 2] = c;
  }
}

/**
 * Mesh a height map over a grid. Level areas collapse into big squares and only real
 * detail gets small ones. Every square lists all the corners its neighbours put along its
 * sides, so nothing is left open between big and small. Cells the outline runs through are
 * cut along it.
 */
class Sheet {
  readonly nx: number;
  readonly ny: number;
  private field: Float32Array;
  /** Where the outline crosses each grid line, shared by both sides of the card. */
  readonly rim: { x: number; y: number }[] = [];
  private across: Int32Array;
  private up: Int32Array;
  readonly segments: [number, number][] = [];

  constructor(readonly w: number, readonly h: number, readonly step: number, dist: (x: number, y: number) => number) {
    this.nx = Math.round(w / step); this.ny = Math.round(h / step);
    const n = this.nx + 1, m = this.ny + 1;
    this.field = new Float32Array(n * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const v = dist(this.x(i), this.y(j));
      // Never exactly on a corner, which would leave a triangle with no area. The outermost
      // line of the grid is always outside, so the outline closes within it.
      const edge = !i || !j || i === this.nx || j === this.ny;
      this.field[j * n + i] = edge ? Math.min(v, -1e-3) : Math.abs(v) < 1e-3 ? 1e-3 : v;
    }
    this.across = new Int32Array(n * m).fill(-1);
    this.up = new Int32Array(n * m).fill(-1);
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
      const at = j * n + i, on = [at, at + 1, at + n + 1, at + n].map((k) => this.field[k] > 0);
      if (on.every((v) => v === on[0])) continue;
      let out = -1, first = -1;
      const side = [() => this.crossing(this.across, at, i, j, 1, 0), () => this.crossing(this.up, at + 1, i + 1, j, 0, 1), () => this.crossing(this.across, at + n, i, j + 1, 1, 0), () => this.crossing(this.up, at, i, j, 0, 1)];
      for (let k = 0; k < 4; k++) {
        if (on[k] === on[(k + 1) % 4]) continue;
        const p = side[k]();
        if (on[k]) out = p;
        else if (out >= 0) { this.segments.push([out, p]); out = -1; } else first = p;
      }
      if (out >= 0) this.segments.push([out, first]);
    }
  }
  private x(i: number) { return (i / this.nx - 0.5) * this.w; }
  private y(j: number) { return (j / this.ny - 0.5) * this.h; }
  private crossing(store: Int32Array, at: number, i: number, j: number, di: number, dj: number) {
    if (store[at] >= 0) return store[at];
    const a = this.field[at], b = this.field[at + di + dj * (this.nx + 1)], t = Math.max(0.04, Math.min(0.96, a / (a - b)));
    this.rim.push({ x: this.x(i) + (di * t * this.w) / this.nx, y: this.y(j) + (dj * t * this.h) / this.ny });
    return (store[at] = this.rim.length - 1);
  }

  /** `z` gives the height at each grid point; `dir` is 1 for the side facing up and −1 for the one facing down. Returns where the rim's points went. */
  build(mesh: Mesh, heights: Float32Array, base: number, dir: 1 | -1): number[] {
    const { nx, ny, field } = this, n = nx + 1, ids = new Int32Array(field.length).fill(-1), used = new Uint8Array(field.length);
    const leaves: [number, number, number][] = [], cut: [number, number][] = [], flat = (x: number, y: number, s: number) => {
      const v = heights[y * n + x];
      for (let j = y; j <= y + s; j++) for (let i = x; i <= x + s; i++) if (heights[j * n + i] !== v || field[j * n + i] <= 0) return false;
      return true;
    };
    const split = (x: number, y: number, s: number) => {
      if (x >= nx || y >= ny) return;
      if (s === 1) {
        const at = y * n + x, count = +(field[at] > 0) + +(field[at + 1] > 0) + +(field[at + n] > 0) + +(field[at + n + 1] > 0);
        if (!count) return;
        for (const k of [at, at + 1, at + n, at + n + 1]) used[k] = 1;
        if (count === 4) leaves.push([x, y, 1]); else cut.push([x, y]);
        return;
      }
      if (x + s <= nx && y + s <= ny && flat(x, y, s)) {
        leaves.push([x, y, s]);
        for (const k of [y * n + x, y * n + x + s, (y + s) * n + x, (y + s) * n + x + s]) used[k] = 1;
        return;
      }
      const t = s / 2;
      split(x, y, t); split(x + t, y, t); split(x, y + t, t); split(x + t, y + t, t);
    };
    for (let y = 0; y < ny; y += 64) for (let x = 0; x < nx; x += 64) split(x, y, 64);

    const id = (k: number) => (ids[k] >= 0 ? ids[k] : (ids[k] = mesh.point(this.x(k % n), this.y(Math.floor(k / n)), dir * (base + heights[k]))));
    const face = (a: number, b: number, c: number) => (dir > 0 ? mesh.face(a, b, c) : mesh.face(a, c, b));
    const ring: number[] = [];
    for (const [x, y, s] of leaves) {
      const at = y * n + x;
      if (s === 1) {
        // Fold along whichever diagonal follows the slope.
        const a = id(at), b = id(at + 1), c = id(at + n + 1), d = id(at + n);
        if (Math.abs(heights[at] - heights[at + n + 1]) <= Math.abs(heights[at + 1] - heights[at + n])) { face(a, b, c); face(a, c, d); } else { face(a, b, d); face(b, c, d); }
        continue;
      }
      ring.length = 0;
      for (let k = 0; k < s; k++) if (used[at + k]) ring.push(at + k);
      for (let k = 0; k < s; k++) if (used[at + s + k * n]) ring.push(at + s + k * n);
      for (let k = 0; k < s; k++) if (used[at + s * n + s - k]) ring.push(at + s * n + s - k);
      for (let k = 0; k < s; k++) if (used[at + (s - k) * n]) ring.push(at + (s - k) * n);
      if (ring.length === 4) { face(id(ring[0]), id(ring[1]), id(ring[2])); face(id(ring[0]), id(ring[2]), id(ring[3])); continue; }
      const mid = id(at + (s / 2) * n + s / 2);
      for (let k = 0; k < ring.length; k++) face(mid, id(ring[k]), id(ring[(k + 1) % ring.length]));
    }
    const rim = this.rim.map((p) => mesh.point(p.x, p.y, dir * base));
    for (const [x, y] of cut) {
      const at = y * n + x, corner = [at, at + 1, at + n + 1, at + n], cross = [this.across[at], this.up[at + 1], this.across[at + n], this.up[at]];
      ring.length = 0;
      for (let k = 0; k < 4; k++) {
        const here = field[corner[k]] > 0;
        if (here) ring.push(id(corner[k]));
        if (here !== field[corner[(k + 1) % 4]] > 0) ring.push(rim[cross[k]]);
      }
      for (let k = 2; k < ring.length; k++) face(ring[0], ring[k - 1], ring[k]);
    }
    return rim;
  }
}

/** Read the relief at each grid point, to the nearest hundredth so that level areas are truly level. */
function sample(sheet: Sheet, r: Float32Array, W: number, H: number, mirrored: boolean): Float32Array {
  const { nx, ny } = sheet, out = new Float32Array((nx + 1) * (ny + 1)), box = Math.max(1, Math.round(W / nx / 2));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const px = ((mirrored ? nx - i : i) / nx) * W, py = (1 - j / ny) * H;
    let sum = 0, count = 0;
    for (let y = Math.max(0, Math.round(py) - box); y < Math.min(H, Math.round(py) + box); y++)
      for (let x = Math.max(0, Math.round(px) - box); x < Math.min(W, Math.round(px) + box); x++) { sum += r[y * W + x]; count++; }
    out[j * (nx + 1) + i] = Math.round((sum / (count || 1)) * 100) / 100;
  }
  return out;
}

export async function buildSolid(d: CardDesign, o: { bothSides: boolean; stage: (s: string) => void }): Promise<Solid> {
  const cm = cardCm(d.landscape), w = cm.w * 10, h = cm.h * 10, short = Math.round(Math.min(w, h) * PPMM);
  const side = async (painter: FrontPainter | BackPainter, stock: (p: Press) => void) => {
    painter.paint(d);
    const bare = new Press(painter.press.w, painter.press.h, short);
    stock(bare);
    await breathe();
    const out = { r: relief(painter.press, bare, d.finish === "wood" || d.finish === "marble"), W: bare.color.canvas.width, H: bare.color.canvas.height };
    painter.press.dispose();
    bare.dispose();
    return out;
  };
  o.stage("Raising the front");
  await breathe();
  const front = await side(new FrontPainter(d, short), (p) => layStock(p, d.finish, d.stock, d.blend, d.stock2));
  let back: typeof front | null = null;
  if (o.bothSides) {
    o.stage("Raising the back");
    await breathe();
    back = await side(new BackPainter(d, short), (p) => layStock(p, d.finish, d.back.color, "flat", d.back.color, 1));
  }
  o.stage("Building the solid");
  await breathe();
  const dist = inside(d, w, h);
  // A tenth of a millimetre is finer than a printer can manage. Step back only if a busy photo makes the file absurd.
  for (const step of [0.1, 0.14, 0.2]) {
    const sheet = new Sheet(w, h, step, dist), mesh = new Mesh();
    const top = sheet.build(mesh, sample(sheet, front.r, front.W, front.H, false), BODY / 2, 1), frontTris = mesh.tris;
    await breathe();
    const low = sheet.build(mesh, back ? sample(sheet, back.r, back.W, back.H, true) : new Float32Array((sheet.nx + 1) * (sheet.ny + 1)), BODY / 2, -1), backTris = mesh.tris - frontTris;
    if (mesh.tris > 1.4e6 && step < 0.2) continue;
    for (const [a, b] of sheet.segments) { mesh.face(top[a], low[a], low[b]); mesh.face(top[a], low[b], top[b]); }
    const pos = mesh.pos.slice(0, mesh.points * 3);
    let lo = 0, hi = 0;
    for (let i = 2; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
    return { pos, tri: mesh.tri.slice(0, mesh.tris * 3), front: frontTris, back: backTris, size: { w, h, t: hi - lo } };
  }
  throw new Error("This card has too much fine detail to print.");
}

/** What colour the cut edge of the card is. */
export const edgeColor = (d: CardDesign) => (paintedEdge(d.finish as Finish) ? d.edge : d.finish === "carbon" ? "#101114" : d.finish === "wood" ? mix(d.stock, "#7a5230", 0.6) : d.stock);

/** Binary STL. It has no units, but every slicer reads it as millimetres. */
export function writeStl({ pos, tri }: Solid): Blob {
  const count = tri.length / 3, out = new DataView(new ArrayBuffer(84 + count * 50));
  new TextEncoder().encodeInto("Cardz, millimetres", new Uint8Array(out.buffer, 0, 80));
  out.setUint32(80, count, true);
  for (let t = 0, o = 84; t < count; t++, o += 50) {
    const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    [nx / l, ny / l, nz / l, pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[c], pos[c + 1], pos[c + 2]].forEach((v, i) => out.setFloat32(o + i * 4, v, true));
  }
  return new Blob([out], { type: "model/stl" });
}

/** 3MF with the painted sides wrapped on, for printers that work in full colour. */
export function write3mf(s: Solid, d: CardDesign, name: string, pictures: { front: Blob; back: Blob }): Map<string, Blob> {
  const { w, h } = s.size, num = (v: number) => (Math.round(v * 1e4) / 1e4).toString(), xml = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const chunks: string[] = [], points = s.pos.length / 3;
  let run: string[] = [];
  const put = (t: string) => { run.push(t); if (run.length > 20000) { chunks.push(run.join("")); run = []; } };
  put(`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02" requiredextensions="m">
<metadata name="Title">${xml(name)}</metadata><metadata name="Application">Cardz</metadata>
<resources>
<m:texture2d id="1" path="/3D/Textures/front.png" contenttype="image/png" tilestyleu="clamp" tilestylev="clamp"/>
<m:texture2d id="2" path="/3D/Textures/back.png" contenttype="image/png" tilestyleu="clamp" tilestylev="clamp"/>
`);
  // Each side only lists the points it uses, so the file doesn't carry two full sets.
  const local = [new Int32Array(points).fill(-1), new Int32Array(points).fill(-1)];
  for (const [k, from, to] of [[0, 0, s.front], [1, s.front, s.front + s.back]] as const) {
    put(`<m:texture2dgroup id="${k + 3}" texid="${k + 1}">`);
    let next = 0;
    for (let i = from * 3; i < to * 3; i++) {
      const p = s.tri[i];
      if (local[k][p] >= 0) continue;
      local[k][p] = next++;
      put(`<m:tex2coord u="${num(0.5 + ((k ? -1 : 1) * s.pos[p * 3]) / w)}" v="${num(0.5 + s.pos[p * 3 + 1] / h)}"/>`);
    }
    put("</m:texture2dgroup>\n");
  }
  put(`<m:colorgroup id="5"><m:color color="${edgeColor(d).toUpperCase()}FF"/></m:colorgroup>\n<object id="6" name="${xml(name)}" type="model" pid="5" pindex="0"><mesh><vertices>`);
  for (let i = 0; i < points; i++) put(`<vertex x="${num(s.pos[i * 3] + w / 2)}" y="${num(s.pos[i * 3 + 1] + h / 2)}" z="${num(s.pos[i * 3 + 2] + BODY)}"/>`);
  put("</vertices><triangles>");
  for (let t = 0; t < s.tri.length / 3; t++) {
    const a = s.tri[t * 3], b = s.tri[t * 3 + 1], c = s.tri[t * 3 + 2], k = t < s.front ? 0 : t < s.front + s.back ? 1 : -1;
    put(`<triangle v1="${a}" v2="${b}" v3="${c}"${k < 0 ? "" : ` pid="${k + 3}" p1="${local[k][a]}" p2="${local[k][b]}" p3="${local[k][c]}"`}/>`);
  }
  put('</triangles></mesh></object>\n</resources>\n<build><item objectid="6"/></build>\n</model>\n');
  chunks.push(run.join(""));
  return new Map([
    ["[Content_Types].xml", new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="png" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodeltexture"/></Types>'])],
    ["_rels/.rels", new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'])],
    ["3D/3dmodel.model", new Blob(chunks)],
    ["3D/_rels/3dmodel.model.rels", new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/Textures/front.png" Id="rel1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dtexture"/><Relationship Target="/3D/Textures/back.png" Id="rel2" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dtexture"/></Relationships>'])],
    ["3D/Textures/front.png", pictures.front],
    ["3D/Textures/back.png", pictures.back],
  ]);
}
