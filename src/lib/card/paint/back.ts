import { encode } from "uqr";
import { faceSize, luminance, mix, readableOn, rng, type BackItem, type CardDesign, type Note, type Placed, type Sticker, type Vinyl } from "../design";
import { HAND, LABEL } from "../fonts";
import { vinylOf } from "../stickers";
import { layStock, stockSurface } from "./finish";
import { dieCut, tinted } from "./images";
import { flecks, inkStroke } from "./pens";
import { FLAT, HOLO, LAID, METAL, Press, type Ctx } from "./press";
import { setType, widthOf } from "./type";

const at = (it: Placed, draw: (c: Ctx) => void) => (c: Ctx) => {
  c.translate(it.x, it.y);
  c.rotate((it.rot * Math.PI) / 180);
  draw(c);
};

/** What each kind of slip looks like until someone picks a colour. */
export const SLIP_COLOR = { sticky: "#ffe566", tape: "#eedfb4", label: "#cf2430" } as const;
const slipOf = (it: Note) => (it.slip && it.slip !== "none" ? it.slip : null);

/** A note's lettering, and how much room it and its slip take up. */
function noteBox(it: Note) {
  const slip = slipOf(it), f = slip === "label" ? LABEL : HAND[it.hand];
  const lines = it.text.split("\n").map((l) => (f.caps ? l.toUpperCase() : l));
  const widths = lines.map((l) => widthOf(l || " ", f) * it.size);
  const tw = Math.max(it.size * 0.6, ...widths);
  const lead = (slip === "tape" ? Math.max(f.lead, 1.3) : f.lead) * it.size, th = lines.length * lead;
  if (slip === "sticky") {
    const side = Math.max(tw, th) + it.size * 1.1;
    return { slip, f, lines, widths, lead, w: side, h: Math.max(side * 0.92, th + it.size * 0.9) };
  }
  return { slip, f, lines, widths, lead, w: slip ? tw + it.size * (slip === "tape" ? 1.3 : 0.9) : tw, h: th };
}

/** Extent of a placed item in its own frame, for hit-testing and handles. */
export function extent(it: Placed): { w: number; h: number } {
  if (it.t === "qr") return { w: it.size, h: it.size };
  if (it.t === "sticker") {
    const a = dieCut(it.src, it.bare)?.aspect ?? 1;
    return a >= 1 ? { w: it.size, h: it.size / a } : { w: it.size * a, h: it.size };
  }
  const { w, h } = noteBox(it);
  return { w, h };
}

/** The paper, tape or plastic a note is written on. Returns how far it stands off the card. */
function slipUnder(p: Press, it: Note, b: ReturnType<typeof noteBox>): number {
  const { slip, w, h } = b;
  if (!slip) return 0;
  const color = it.slipColor ?? SLIP_COLOR[slip];
  if (slip === "sticky") {
    const sheet = at(it, (c) => c.fillRect(-w / 2, -h / 2, w, h));
    softEdge(p, sheet, it.size * 3);
    p.mark(sheet, color, { h: FLAT, r: 214, m: LAID });
    // Stuck along the top, lifting towards the bottom.
    at(it, (c) => {
      const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, "rgba(0,0,0,.07)");
      g.addColorStop(0.2, "rgba(0,0,0,0)");
      g.addColorStop(0.72, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(255,255,255,.3)");
      c.fillStyle = g;
      c.fillRect(-w / 2, -h / 2, w, h);
    })(alone(p.color));
    p.color.restore();
    p.relief(sheet, 22, 5);
    return 22;
  }
  const gap = it.size * (slip === "label" ? 0.05 : 0.03), r = rng(Math.round(it.size * 7 + b.lines.length * 131));
  const strips = new Path2D();
  b.lines.forEach((l, i) => {
    if (!l.trim()) return;
    const len = b.widths[i] + it.size * (slip === "tape" ? 1.3 : 0.9), y = (i - b.lines.length / 2) * b.lead + gap / 2, tall = b.lead - gap, x = len / 2;
    if (slip === "label") return strips.roundRect(-x, y, len, tall, tall * 0.05);
    // Tape tears in little teeth, never the same way twice.
    const teeth = 7, ragged = () => (r() - 0.35) * it.size * 0.13;
    strips.moveTo(-x + ragged(), y);
    strips.lineTo(x + ragged(), y);
    for (let t = 1; t < teeth; t++) strips.lineTo(x + ragged(), y + (tall * t) / teeth);
    strips.lineTo(x + ragged(), y + tall);
    strips.lineTo(-x + ragged(), y + tall);
    for (let t = teeth - 1; t > 0; t--) strips.lineTo(-x + ragged(), y + (tall * t) / teeth);
    strips.closePath();
  });
  const draw = at(it, (c) => c.fill(strips));
  const lift = slip === "label" ? 30 : 12;
  softEdge(p, draw, it.size * (slip === "label" ? 2 : 0.8));
  if (slip === "tape") {
    // Thin enough for the card to show through.
    alone(p.color).globalAlpha = 0.9;
    p.color.fillStyle = color;
    draw(p.color);
    p.color.restore();
    alone(p.surf).fillStyle = `rgb(${FLAT},196,${LAID})`;
    draw(p.surf);
    p.surf.restore();
  } else p.mark(draw, color, { h: FLAT, r: 84, m: LAID });
  p.relief(draw, lift, 3);
  return lift;
}
const alone = (c: Ctx) => { c.save(); return c; };

const VINYL: Record<Vinyl, { r: number; m: number }> = {
  gloss: { r: 74, m: 0 }, matte: { r: 186, m: LAID }, holo: { r: 66, m: HOLO }, glitter: { r: 80, m: 0 }, gold: { r: 104, m: METAL },
};

/** The sticker's own printing, turned to gold leaf if that is what it is made of. */
const leaf = { gold: new WeakMap<HTMLCanvasElement, HTMLCanvasElement>(), holo: new WeakMap<HTMLCanvasElement, HTMLCanvasElement>() };
function printOf(it: Sticker, color: HTMLCanvasElement, shape: HTMLCanvasElement): HTMLCanvasElement {
  const kind = vinylOf(it);
  if (kind !== "gold" && kind !== "holo") return color;
  let el = leaf[kind].get(color);
  if (el) return el;
  el = document.createElement("canvas");
  el.width = color.width; el.height = color.height;
  const c = el.getContext("2d")!;
  const all = (op: GlobalCompositeOperation, fill: string) => { c.globalCompositeOperation = op; c.fillStyle = fill; c.fillRect(0, 0, el!.width, el!.height); };
  c.drawImage(color, 0, 0);
  if (kind === "gold") {
    // Greyscale, lifted so dark parts are deep gold rather than black, then gold over the lot.
    all("saturation", "#808080");
    all("screen", "#5e5e5e");
    all("multiply", "#ffd26a");
  } else all("screen", "#3c3c3c"); // Ink on foil is translucent, so the shine comes through it.
  c.globalCompositeOperation = "destination-in";
  c.drawImage(shape, 0, 0);
  leaf[kind].set(color, el);
  return el;
}

export function drawPlaced(p: Press, it: Placed) {
  if (it.t === "note") {
    const b = noteBox(it), up = slipUnder(p, it, b), label = b.slip === "label";
    const draw = at(it, (c) => {
      setType(c, b.f, it.size);
      c.textAlign = "center";
      c.textBaseline = "middle";
      const drop = label ? it.size * 0.03 : 0;
      b.lines.forEach((l, i) => c.fillText(l, 0, (i - (b.lines.length - 1) / 2) * b.lead + drop));
    });
    // A label maker stretches the plastic until it turns white.
    p.mark(draw, label ? mix(it.slipColor ?? SLIP_COLOR.label, "#ffffff", 0.9) : it.color, { h: FLAT + up, r: label ? 120 : 140, m: b.slip ? LAID : 0 });
    p.relief(draw, label ? 42 : -4, label ? 5 : 4);
    return;
  }

  const lift = 34;
  if (it.t === "qr") {
    const code = encode(it.data, { ecc: "M", border: 0 });
    const pad = it.size * 0.07;
    const cell = (it.size - pad * 2) / code.size;
    const plate = at(it, (c) => {
      c.beginPath();
      c.roundRect(-it.size / 2, -it.size / 2, it.size, it.size, it.size * 0.05);
      c.fill();
    });
    softEdge(p, plate, it.size);
    p.mark(plate, "#ffffff", { h: FLAT, r: 88, m: 0 });
    p.relief(plate, lift, 3);
    // Dark modules on white always scan; a pale choice is darkened until it does.
    const ink = luminance(it.color) > 0.2 ? mix(it.color, "#000000", 0.7) : it.color;
    p.mark(at(it, (c) => {
      c.beginPath();
      const o = -it.size / 2 + pad;
      for (let y = 0; y < code.size; y++) {
        for (let x = 0; x < code.size; x++) if (code.data[y][x]) c.rect(o + x * cell, o + y * cell, cell * 1.02, cell * 1.02);
      }
      c.fill();
    }), ink, { h: FLAT + lift, r: 88, m: 0 });
    return;
  }

  const cut = dieCut(it.src, it.bare);
  if (!cut) return;
  const kind = vinylOf(it), v = VINYL[kind];
  // The bitmap is square with the art centred, so the box is the longest side.
  const box = (c: Ctx, img: CanvasImageSource) => c.drawImage(img, -it.size / 2, -it.size / 2, it.size, it.size);
  softEdge(p, at(it, (c) => box(c, cut.shape)), it.size);
  at(it, (c) => box(c, printOf(it, cut.color, cut.shape)))(alone(p.color));
  p.color.restore();
  const face = tinted(it.src, cut, `${kind}|${!!it.bare}`, (c) => (kind === "glitter" ? flecks(c, "surf", "") : `rgb(${FLAT},${v.r},${v.m})`));
  at(it, (c) => box(c, face))(alone(p.surf));
  p.surf.restore();
  p.relief(at(it, (c) => box(c, cut.shape)), lift, 3);
}

/** The thin line of shade where vinyl meets card. */
const softEdge = (p: Press, draw: (c: Ctx) => void, size: number) => p.cast(draw, "rgba(0,0,0,.42)", Math.min(12, size * 0.04), 1.5, 3);

export function paper(p: Press, d: CardDesign) {
  const kind = d.back.paper;
  if (kind === "blank") return;
  const line = mix(d.back.color, readableOn(d.back.color), 0.3);
  const s = stockSurface(d.finish), { w, h } = p, wide = w > h;
  p.mark((c) => {
    const g = 62;
    // Clear of the slot a lanyard hangs from.
    const top = 210;
    const rule = (x0: number, y0: number, x1: number, y1: number) => { c.moveTo(x0, y0); c.lineTo(x1, y1); };
    c.lineWidth = 2.4;
    c.lineJoin = "round";
    c.beginPath();
    switch (kind) {
      case "dots":
        for (let y = g; y < h; y += g) for (let x = g / 2 + 9; x < w; x += g) { c.moveTo(x + 4, y); c.arc(x, y, 4, 0, 7); }
        c.fill();
        return;
      case "ruled":
        for (let y = top; y < h - 40; y += 78) rule(70, y, w - 70, y);
        break;
      case "grid":
        for (let y = g; y < h; y += g) rule(0, y, w, y);
        for (let x = g / 2 + 9; x < w; x += g) rule(x, 0, x, h);
        break;
      case "isometric": {
        const s3 = Math.tan(Math.PI / 6), step = 80;
        for (let x = (w / 2) % (step * 0.866); x < w; x += step * 0.866) rule(x, 0, x, h);
        for (let y = -w * s3 - ((w * s3) % step); y < h + w * s3; y += step) { rule(0, y, w, y + w * s3); rule(0, y + w * s3, w, y); }
        break;
      }
      case "music":
        for (let y = top; y < h - 130; y += 196) for (let i = 0; i < 5; i++) rule(70, y + i * 22, w - 70, y + i * 22);
        for (let y = top; y < h - 130; y += 196) { rule(70, y, 70, y + 88); rule(w - 70, y, w - 70, y + 88); }
        break;
      case "checklist":
        for (let y = top; y < h - 90; y += 118) { c.roundRect(78, y - 46, 50, 50, 9); rule(164, y + 4, w - 78, y + 4); }
        break;
      case "postcard": {
        const m = 78, stamp = wide ? { x: w - m - 190, y: m, w: 190, h: 236 } : { x: w - m - 190, y: h * 0.56, w: 190, h: 236 };
        if (wide) rule(w / 2, top, w / 2, h - m); else rule(m, h * 0.52, w - m, h * 0.52);
        c.rect(stamp.x, stamp.y, stamp.w, stamp.h);
        const x0 = wide ? w / 2 + 70 : m;
        for (let i = 0; i < 4; i++) { const y = h - m - 20 - i * (wide ? 96 : 92); rule(x0, y, w - m, y); }
      }
    }
    c.stroke();
  }, line, { ...s, m: 0, r: 150 });
}

/**
 * Paints the back and remembers what it painted. Adding a stroke to a busy
 * card draws one stroke, not the whole card again.
 */
export class BackPainter {
  readonly press: Press;
  private base = "";
  private items: readonly BackItem[] = [];

  constructor(d: CardDesign, texShort: number) {
    const { w, h } = faceSize(d);
    this.press = new Press(w, h, texShort);
  }

  /** Returns false when nothing changed. `lifted` is left off while it is being dragged. */
  paint(d: CardDesign, lifted: string | null = null): boolean {
    const items = lifted ? d.back.items.filter((i) => i.id !== lifted) : d.back.items;
    const base = `${d.finish}|${d.back.color}|${d.back.paper}`;
    const grows = base === this.base && items.length >= this.items.length && this.items.every((it, i) => it === items[i]);
    if (grows && items.length === this.items.length) return false;
    if (!grows) {
      layStock(this.press, d.finish, d.back.color, "flat", d.back.color, 1);
      paper(this.press, d);
    }
    const dark = luminance(d.back.color) < 0.16;
    for (const it of grows ? items.slice(this.items.length) : items) {
      if (it.t === "stroke") inkStroke(this.press, it, dark);
      else drawPlaced(this.press, it);
    }
    this.base = base;
    this.items = items;
    return true;
  }

  /** Forget everything, e.g. after a font or picture finishes loading. */
  reset() { this.base = ""; this.items = []; }
}
