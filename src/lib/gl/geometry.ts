import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import type { Shape } from "@/lib/card/design";
import { BITE_CM, cornerCm, outline } from "@/lib/card/outline";

/** Card size in centimetres (ID-1). One world unit is one centimetre. */
export const CARD_SHORT = 5.4;
export const CARD_LONG = 8.56;
export const SLOT = { w: 1.5, h: 0.32, fromTop: 0.62 };

export const cardCm = (landscape: boolean) =>
  landscape ? { w: CARD_LONG, h: CARD_SHORT } : { w: CARD_SHORT, h: CARD_LONG };

/** Points, their outward normals, and the same points moved in by the width of the broken edge. */
type Ring = { p: Vector2[]; n: Vector2[]; q: Vector2[] };
/** How far the edges are eased. */
const BEVEL = 0.013;

/** Rounded rectangle with exact outward normals, counter-clockwise. */
function roundedRect(w: number, h: number, r: number, seg: number, cx = 0, cy = 0): Ring {
  const p: Vector2[] = [], n: Vector2[] = [];
  const corners = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const;
  for (const [sx, sy, q] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = ((q + i / seg) * Math.PI) / 2;
      const c = Math.cos(a), s = Math.sin(a);
      p.push(new Vector2(cx + sx * (w / 2 - r) + c * r, cy + sy * (h / 2 - r) + s * r));
      n.push(new Vector2(c, s));
    }
  }
  return { p, n, q: p.map((v, i) => new Vector2(v.x - n[i].x * BEVEL, v.y - n[i].y * BEVEL)) };
}

function blank(w: number, h: number, shape: Shape, corner: number): Ring {
  const at = (inset: number) => outline(w, h, shape, cornerCm(corner), BITE_CM, inset);
  const rim = at(0);
  return { p: rim.map((v) => new Vector2(v.x, v.y)), n: rim.map((v) => new Vector2(v.nx, v.ny)), q: at(BEVEL).map((v) => new Vector2(v.x, v.y)) };
}

export type CardGeometry = { front: BufferGeometry; back: BufferGeometry; edge: BufferGeometry };
const cards = new Map<string, CardGeometry>();

/**
 * Card blank with a punched lanyard slot and softly broken edges. Cached by
 * shape, so a wall of cards shares a handful of geometries.
 */
export function cardGeometry(landscape: boolean, shape: Shape, corner: number, slot: boolean, t: number): CardGeometry {
  const key = `${landscape}|${shape}|${corner.toFixed(2)}|${slot}|${t}`;
  const hit = cards.get(key);
  if (hit) return hit;
  const { w, h } = cardCm(landscape);
  const outer = blank(w, h, shape, corner);
  const hole = slot ? roundedRect(SLOT.w, SLOT.h, SLOT.h / 2 - 0.001, 8, 0, h / 2 - SLOT.fromTop) : null;
  // A hole's surface faces its own centre and winds the other way.
  const inner: Ring | null = hole && {
    p: [...hole.p].reverse(), n: [...hole.n].reverse().map((v) => v.clone().negate()),
    q: hole.p.map((v, i) => new Vector2(v.x + hole.n[i].x * BEVEL, v.y + hole.n[i].y * BEVEL)).reverse(),
  };

  const contour = outer.q;
  const holes = inner ? [inner.q] : [];
  const tris = ShapeUtils.triangulateShape(contour, holes);
  const flat = [...contour, ...holes.flat()];

  const face = (z: number, dir: 1 | -1) => {
    const g = new BufferGeometry();
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const v of flat) {
      pos.push(v.x, v.y, z);
      nor.push(0, 0, dir);
      uv.push(0.5 + (dir * v.x) / w, 0.5 + v.y / h);
    }
    for (const [a, b, c] of tris) {
      // Earcut's winding depends on input order; orient each triangle explicitly.
      const area = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[c].x - flat[a].x) * (flat[b].y - flat[a].y);
      if (area * dir > 0) idx.push(a, b, c);
      else idx.push(a, c, b);
    }
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };

  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const arc = 4;
  // `o` runs from 0, at the broken edge's inner line, to 1 at the full outline.
  const profile: { o: number; z: number; nz: number; nr: number }[] = [];
  for (let i = 0; i <= arc; i++) {
    const a = ((i / arc) * Math.PI) / 2;
    profile.push({ o: Math.sin(a), z: t / 2 - BEVEL + BEVEL * Math.cos(a), nz: Math.cos(a), nr: Math.sin(a) });
  }
  for (let i = arc; i >= 0; i--) profile.push({ ...profile[i], z: -profile[i].z, nz: -profile[i].nz });
  for (const ring of inner ? [outer, inner] : [outer]) {
    const start = pos.length / 3;
    const n = ring.p.length;
    for (const s of profile) {
      for (let i = 0; i < n; i++) {
        const { p, q } = ring;
        pos.push(q[i].x + (p[i].x - q[i].x) * s.o, q[i].y + (p[i].y - q[i].y) * s.o, s.z);
        nor.push(ring.n[i].x * s.nr, ring.n[i].y * s.nr, s.nz);
      }
    }
    for (let r = 0; r < profile.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = start + r * n + i, b = start + r * n + j, c = a + n, d = b + n;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  const edge = new BufferGeometry();
  edge.setAttribute("position", new Float32BufferAttribute(pos, 3));
  edge.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  edge.setIndex(idx);

  const made = { front: face(t / 2, 1), back: face(-t / 2, -1), edge };
  cards.set(key, made);
  if (cards.size > 40) {
    const [k, old] = cards.entries().next().value!;
    old.front.dispose(); old.back.dispose(); old.edge.dispose();
    cards.delete(k);
  }
  return made;
}
