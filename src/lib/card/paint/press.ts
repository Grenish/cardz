/**
 * A two-plate printing press.
 *
 * Every mark is laid down twice from the same drawing commands: once on the
 * colour plate, once on the surface plate. The surface plate packs height (R),
 * roughness (G) and metalness (B) into one texture, so foil shines, letterpress
 * sinks and stickers stand proud without extra maps or draw calls.
 */
export type Ctx = CanvasRenderingContext2D;
export type Surf = { h: number; r: number; m: number };
export type Fill = string | CanvasGradient | CanvasPattern;
type Draw = (c: Ctx) => void;

/** Flat paper sits mid-range so marks can go up or down. */
export const FLAT = 128;
/** Ordinary metal. Full 255 is reserved for foil that splits light into colour. */
export const METAL = 204;
export const HOLO = 255;
/** Not metal at all, but paper or tape lying on the card, so the card's own grain stops at its edge. */
export const LAID = 30;

const rgb = (s: Surf) => `rgb(${s.h},${s.r},${s.m})`;

export class Press {
  readonly color: Ctx;
  readonly surf: Ctx;
  readonly k: number;

  constructor(readonly w: number, readonly h: number, texShort: number) {
    this.k = texShort / Math.min(w, h);
    const make = () => {
      const el = document.createElement("canvas");
      el.width = Math.round(w * this.k);
      el.height = Math.round(h * this.k);
      const c = el.getContext("2d")!;
      c.scale(this.k, this.k);
      return c;
    };
    this.color = make();
    this.surf = make();
  }

  /** Lay the stock. A null colour leaves the plate clear, for acrylic. */
  base(color: Fill | null, s: Surf) {
    this.color.clearRect(0, 0, this.w, this.h);
    if (color) {
      this.color.fillStyle = color;
      this.color.fillRect(0, 0, this.w, this.h);
    }
    this.surf.fillStyle = rgb(s);
    this.surf.fillRect(0, 0, this.w, this.h);
  }

  mark(draw: Draw, fill: Fill, s: Surf | Fill) {
    const under = typeof s === "object" && "h" in s ? rgb(s) : s;
    for (const [c, style] of [[this.color, fill], [this.surf, under]] as const) {
      c.save();
      c.fillStyle = style;
      c.strokeStyle = style;
      draw(c);
      c.restore();
    }
  }

  /** Raise (+) or sink (−) a shape with a soft shoulder, touching height only. */
  relief(draw: Draw, amount: number, shoulder = 5) {
    const c = this.surf;
    const off = this.w * 3;
    c.save();
    // The shape itself is drawn off-plate; only its blurred shadow lands. This is
    // the one blur every browser's canvas supports.
    c.globalCompositeOperation = amount > 0 ? "lighter" : "difference";
    c.shadowColor = `rgb(${Math.abs(Math.round(amount))},0,0)`;
    c.shadowBlur = shoulder * this.k;
    c.shadowOffsetX = off * this.k;
    c.translate(-off, 0);
    c.fillStyle = c.strokeStyle = "#000";
    draw(c);
    c.restore();
  }

  /** Only the soft shadow of a shape, on the colour plate. */
  cast(draw: Draw, color: string, blur: number, dx = 0, dy = 0) {
    const c = this.color, off = this.w * 3;
    c.save();
    c.shadowColor = color;
    c.shadowBlur = blur * this.k;
    c.shadowOffsetX = (off + dx) * this.k;
    c.shadowOffsetY = dy * this.k;
    c.translate(-off, 0);
    c.fillStyle = c.strokeStyle = "#000";
    draw(c);
    c.restore();
  }

  clip(path: Path2D, run: () => void) {
    this.color.save();
    this.surf.save();
    this.color.clip(path);
    this.surf.clip(path);
    run();
    this.color.restore();
    this.surf.restore();
  }

  dispose() {
    // Releases the backing store straight away on iOS, which is slow to collect canvases.
    this.color.canvas.width = this.surf.canvas.width = 0;
  }
}
