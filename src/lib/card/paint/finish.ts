import { luminance, mix, readableOn, type Blend, type CardDesign, type Finish } from "../design";
import { paintStone, paintTimber } from "./natural";
import { FLAT, HOLO, METAL, type Ctx, type Fill, type Press, type Surf } from "./press";

const SURFACE: Record<Finish, Surf> = {
  cotton: { h: FLAT, r: 236, m: 0 },
  soft: { h: FLAT, r: 150, m: 0 },
  gloss: { h: FLAT, r: 118, m: 0 },
  leather: { h: FLAT, r: 158, m: 0 },
  wood: { h: FLAT, r: 172, m: 0 },
  marble: { h: FLAT, r: 104, m: 0 },
  steel: { h: FLAT, r: 102, m: METAL },
  mirror: { h: FLAT, r: 12, m: METAL },
  holo: { h: FLAT, r: 70, m: HOLO },
  glitter: { h: FLAT, r: 112, m: METAL },
  acrylic: { h: FLAT, r: 26, m: 0 },
  carbon: { h: FLAT, r: 112, m: 0 },
};
export const stockSurface = (f: Finish) => SURFACE[f];

/** Bare maple, before any stain. */
const MAPLE = [0.98, 0.83, 0.63];

/** What the bare stock looks like. Null means clear. */
export function stockColor(f: Finish, stock: string): string | null {
  switch (f) {
    case "acrylic": return null;
    case "carbon": return mix(stock, "#0b0c0e", 0.86);
    // Pure tints read as plastic once metallic, so keep some steel in them.
    case "steel": return mix(stock, "#c9ccd1", 0.28);
    case "mirror": return mix(stock, "#eceef1", 0.3);
    case "holo": return mix(stock, "#e9ecf2", 0.45);
    case "wood": {
      // The colour soaks in like a stain: the timber always shows through, less so under a strong dye.
      const n = parseInt(mix(stock, "#ffffff", 0.12).slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      const dye = (Math.max(...rgb) - Math.min(...rgb)) / 255;
      const ch = (shift: number, k: number) => Math.round(((n >> shift) & 255) * (k + (1 - k) * Math.min(0.75, dye * 1.5)));
      return `#${((1 << 24) | (ch(16, MAPLE[0]) << 16) | (ch(8, MAPLE[1]) << 8) | ch(0, MAPLE[2])).toString(16).slice(1)}`;
    }
    default: return stock;
  }
}

/** Two stock colours run together. `from` is at the top. */
function blended(c: Ctx, w: number, h: number, blend: Blend, from: string, to: string): Fill {
  if (blend === "flat") return from;
  if (blend === "glow") {
    const g = c.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.hypot(w, h) * 0.56);
    g.addColorStop(0, to);
    g.addColorStop(1, from);
    return g;
  }
  const slant = blend === "slant" || blend === "halves";
  // Square to the diagonal, so a slanted join runs from corner to corner.
  const k = (w * h) / (w * w + h * h);
  const g = slant ? c.createLinearGradient(w / 2 - h * k, h / 2 - w * k, w / 2 + h * k, h / 2 + w * k) : c.createLinearGradient(0, h * 0.08, 0, h * 0.96);
  g.addColorStop(blend === "halves" ? 0.5 : 0, from);
  g.addColorStop(blend === "halves" ? 0.5 : 1, to);
  return g;
}

/** Lay the bare card: its colour or colours, and whatever the material itself is marked with. */
export function layStock(p: Press, f: Finish, stock: string, blend: Blend = "flat", stock2 = stock, side = 0) {
  const a = stockColor(f, stock), b = stockColor(f, stock2);
  p.base(a && b ? blended(p.color, p.w, p.h, blend, a, b) : null, stockSurface(f));
  if (f === "wood") paintTimber(p, side);
  else if (f === "marble") paintStone(p, mix(stock, readableOn(stock), luminance(stock) > 0.4 ? 0.62 : 0.5), luminance(stock) > 0.4, side);
}

const FOIL = { gold: "#f0bd55", silver: "#e9ecf0", copper: "#ea9a72", black: "#3a3d45", rainbow: "#eceff5" } as const;

/** Materials with a figure of their own, which nothing should paint over. */
const MARKED: ReadonlySet<Finish> = new Set(["wood", "marble"]);

/** Ink soaks into the matt materials and sits on the shiny ones. */
const matt = (f: Finish) => f === "cotton" || f === "wood" || f === "leather";
const inkOn = (f: Finish) => (matt(f) ? 200 : f === "glitter" ? 84 : 118);

/** Lay down artwork using the card's print method. */
export function hero(p: Press, d: CardDesign, color: string, draw: (c: Ctx) => void, fine = false) {
  const amount = fine ? 0.55 : 1;
  const dark = luminance(stockColor(d.finish, d.stock) ?? d.stock) <= 0.4;
  switch (d.print) {
    case "ink":
      return p.mark(draw, color, { h: FLAT, r: inkOn(d.finish), m: 0 });
    case "raised":
      p.mark(draw, color, { h: FLAT, r: 62, m: 0 });
      return p.relief(draw, 64 * amount, 7);
    case "press":
      p.mark(draw, mix(color, "#000000", 0.08), { h: FLAT, r: 214, m: 0 });
      return p.relief(draw, -88 * amount, 7);
    case "spot":
      // Clear varnish: whatever is underneath, slightly deeper, and very smooth.
      p.mark(draw, d.finish === "acrylic" ? mix(d.stock, "#000000", 0.07) : dark ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.08)", { h: FLAT, r: 18, m: 0 });
      return p.relief(draw, 46 * amount, 5);
    case "emboss":
      // No ink at all, just the card pushed up from behind. Light gathers less in the crease round its foot.
      p.cast(draw, dark ? "rgba(0,0,0,.6)" : "rgba(40,30,20,.34)", 15);
      p.color.save();
      p.color.fillStyle = p.color.strokeStyle = stockColor(d.finish, d.stock) && d.blend === "flat" && !MARKED.has(d.finish) ? mix(stockColor(d.finish, d.stock)!, "#ffffff", dark ? 0.07 : 0.25) : "rgba(255,255,255,.14)";
      draw(p.color);
      p.color.restore();
      return p.relief(draw, 118 * amount, 6);
    case "engrave": {
      // The beam scorches wood and leather, and frosts metal, stone and plastic.
      const f = d.finish;
      if (f === "wood" || f === "leather") {
        p.mark(draw, f === "wood" ? "rgba(38,18,6,.84)" : "rgba(12,8,6,.62)", { h: FLAT, r: 232, m: 0 });
        return p.relief(draw, -84 * amount, 5);
      }
      const frost = f === "acrylic" || f === "carbon" || f === "marble" || dark;
      const metal = f === "steel" || f === "mirror" || f === "glitter";
      p.mark(draw, metal ? "#f4f5f7" : frost ? "rgba(255,255,255,.78)" : "rgba(16,14,12,.74)", { h: FLAT, r: metal ? 176 : 226, m: 0 });
      return p.relief(draw, -56 * amount, 4);
    }
    default: {
      const foil = d.print === "tint" ? mix(color, "#ffffff", 0.1) : FOIL[d.print];
      p.mark(draw, foil, { h: FLAT, r: d.print === "rainbow" ? 60 : d.print === "black" ? 40 : 56, m: d.print === "rainbow" ? HOLO : METAL });
      return p.relief(draw, -26 * amount, 4);
    }
  }
}

/** Small text stays plain ink whatever the print method, as on a real press. */
export function small(p: Press, d: CardDesign, color: string, draw: (c: Ctx) => void) {
  // Fine type gets lost among the flakes without a quiet patch under it.
  if (d.finish === "glitter") p.cast(draw, luminance(color) > 0.35 ? "rgba(0,0,0,.6)" : "rgba(255,255,255,.6)", 16);
  p.mark(draw, color, { h: FLAT, r: matt(d.finish) ? 205 : d.finish === "glitter" ? 84 : 122, m: 0 });
}
