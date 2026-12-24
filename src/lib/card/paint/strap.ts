import { mix, readableOn, rng, STRAP_CM, type CardDesign } from "../design";
import { DISPLAY, type Type } from "../fonts";
import { setType, widthOf } from "./type";

type Strap = CardDesign["lanyard"];
const FACE: Type = { ...DISPLAY.mona, track: 0.02 };
const LONGEST = 4096;

const PRIDE = ["#e8283f", "#ff8a1f", "#ffd62e", "#2fa84f", "#2563eb", "#7c3aed"];
/** Straps that bring colours of their own, or blend the two. */
const OWN = (l: Strap) => l.pattern === "rainbow" || l.pattern === "fade";

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.44 : r;
    if (i) c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
}

/** Everything but lettering, over `w` × `h` pixels at `px` per centimetre. Repeats every `REPEAT` centimetres. */
const REPEAT = 3;
function ground(c: CanvasRenderingContext2D, l: Strap, w: number, h: number, px: number) {
  c.fillStyle = l.color;
  c.fillRect(0, 0, w, h);
  c.fillStyle = l.color2;
  switch (l.pattern) {
    case "stripe": {
      const s = h * 0.085, at = h * 0.15;
      c.fillRect(0, at, w, s);
      c.fillRect(0, h - at - s, w, s);
      break;
    }
    case "band": {
      const step = px * 1.5;
      c.beginPath();
      for (let x = -Math.ceil(h / step) * step; x < w + h; x += step) {
        c.moveTo(x, 0); c.lineTo(x + step / 2, 0); c.lineTo(x + step / 2 + h * 0.5, h); c.lineTo(x + h * 0.5, h);
      }
      c.fill();
      break;
    }
    case "check": {
      const rows = Math.round(h / px / 0.375), s = h / rows, a = (px * 3) / 8;
      for (let y = 0; y < rows; y++) for (let x = 0; x * a < w; x++) if ((x + y) % 2) c.fillRect(x * a, y * s, a + 0.5, s + 0.5);
      break;
    }
    case "chevron": {
      const step = px * 0.75, arm = Math.min(h * 0.5, step * 0.9);
      c.beginPath();
      for (let x = -step * 3; x < w + step * 2; x += step) {
        c.moveTo(x, 0); c.lineTo(x + step / 2, 0); c.lineTo(x + step / 2 + arm, h / 2); c.lineTo(x + step / 2, h);
        c.lineTo(x, h); c.lineTo(x + arm, h / 2); c.closePath();
      }
      c.fill();
      break;
    }
    case "dots":
    case "stars": {
      const big = l.pattern === "stars", step = px * (big ? 0.75 : 0.5), rows = Math.max(1, Math.round(h / px / (big ? 0.62 : 0.42)));
      c.beginPath();
      for (let j = 0; j < rows; j++) for (let x = (j % 2 ? step / 2 : 0) - step; x < w + step; x += step) {
        const y = ((j + 0.5) * h) / rows;
        if (big) star(c, x, y, px * 0.21); else { c.moveTo(x + px * 0.085, y); c.arc(x, y, px * 0.085, 0, 7); }
      }
      c.fill();
      break;
    }
    case "plaid": {
      const warp = (y: number, t: number, a: number) => { c.globalAlpha = a; c.fillRect(0, y * h, w, t * h); };
      const weft = (x: number, t: number, a: number) => { c.globalAlpha = a; for (let o = 0; o < w; o += px * 1.5) c.fillRect(o + x * px, 0, t * px, h); };
      warp(0.22, 0.26, 0.5); warp(0.7, 0.05, 0.9);
      weft(0.15, 0.42, 0.5); weft(0.78, 0.07, 0.9); weft(1.02, 0.07, 0.9);
      c.fillStyle = mix(l.color, "#000000", 0.5);
      warp(0.84, 0.05, 0.6); weft(1.26, 0.07, 0.6);
      c.globalAlpha = 1;
      break;
    }
    case "camo": {
      const r = rng(907);
      for (const color of [mix(l.color, l.color2, 0.45), l.color2, mix(l.color, "#000000", 0.55)]) {
        c.fillStyle = color;
        c.beginPath();
        for (let n = 0; n < 9; n++) {
          const x0 = r() * REPEAT, y0 = r() * 2, lean = (r() - 0.5) * 0.9;
          for (let k = 0; k < 4; k++) {
            const x = x0 + (k - 1.5) * 0.17, y = y0 + (r() - 0.5) * 0.26, rx = 0.13 + r() * 0.18, ry = 0.07 + r() * 0.1;
            for (let o = -REPEAT; o * px < w + REPEAT * px; o += REPEAT) { c.moveTo((x + o) * px + rx * px * Math.cos(lean), y * px + rx * px * Math.sin(lean)); c.ellipse((x + o) * px, y * px, rx * px, ry * px, lean, 0, 7); }
          }
        }
        c.fill();
      }
      break;
    }
    case "fade": {
      const g = c.createLinearGradient(0, h * 0.06, 0, h * 0.94);
      g.addColorStop(0, l.color);
      g.addColorStop(1, l.color2);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      break;
    }
    case "rainbow":
      PRIDE.forEach((color, i) => { c.fillStyle = color; c.fillRect(0, (i * h) / 6, w, h / 6 + 1); });
  }
}

/** The selvedge is woven tighter and takes less light. */
function selvedge(c: CanvasRenderingContext2D, l: Strap, w: number, h: number, px: number) {
  const e = px * 0.045;
  c.fillStyle = OWN(l) ? "rgba(0,0,0,.16)" : mix(l.color, readableOn(l.color), 0.14);
  c.fillRect(0, 0, w, e);
  c.fillRect(0, h - e, w, e);
}

/** One repeat of the printed strap, `across` pixels wide. Runs along x; returns its length in centimetres. */
export function paintStrap(canvas: HTMLCanvasElement, l: Strap, fallbackText: string, across: number): number {
  const wide = STRAP_CM[l.width];
  const text = l.pattern === "text" ? (l.text || fallbackText).trim() : "";
  // Lettering sits at the same margin on every width.
  const size = wide * 0.49;
  const cm = text ? widthOf(text, FACE) * size + 0.9 + wide * 0.35 : REPEAT;
  // Whole-number canvas sizes, so the repeat meets itself without a seam.
  const px = Math.min(across / wide, LONGEST / cm);
  const w = (canvas.width = Math.round(cm * px)), h = (canvas.height = Math.round(wide * px));
  const c = canvas.getContext("2d")!;
  ground(c, l, w, h, px);
  if (text) {
    c.fillStyle = l.color2;
    setType(c, FACE, size * px);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, w / 2, h / 2 + size * px * 0.06);
  }
  selvedge(c, l, w, h, px);
  return cm;
}

/**
 * The end of the strap where it folds round the ring: `long` centimetres of
 * plain webbing with a box and cross sewn through both flat parts, each `flat`
 * centimetres tall.
 */
export function paintTab(canvas: HTMLCanvasElement, l: Strap, long: number, flat: number, across: number) {
  const wide = STRAP_CM[l.width], px = across / wide;
  const w = (canvas.width = Math.round(long * px)), h = (canvas.height = across);
  const c = canvas.getContext("2d")!;
  ground(c, l, w, h, px);
  selvedge(c, l, w, h, px);

  const thread = OWN(l) ? "#f4f4f2" : mix(l.color, readableOn(l.color), 0.42);
  const inset = 0.15, x0 = 0.17, x1 = flat - 0.12, y0 = inset, y1 = wide - inset;
  const runs = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0], [x0, y0, x1, y1], [x0, y1, x1, y0]];
  const path = (each: (a: number, b: number, cx: number, cy: number) => void) => {
    for (const side of [0, 1]) for (const [ax, ay, bx, by] of runs) {
      const f = (x: number) => (side ? long - x : x) * px;
      each(f(ax), ay * px, f(bx), by * px);
    }
  };
  c.lineCap = "round";
  // The seam pulls the cloth down around it.
  c.save();
  c.filter = `blur(${px * 0.045}px)`;
  c.strokeStyle = "rgba(0,0,0,.42)";
  c.lineWidth = px * 0.11;
  c.beginPath();
  path((ax, ay, bx, by) => { c.moveTo(ax, ay); c.lineTo(bx, by); });
  c.stroke();
  c.restore();
  const stitches = (color: string, width: number, dx: number, dy: number) => {
    c.strokeStyle = color;
    c.lineWidth = px * width;
    c.beginPath();
    path((ax, ay, bx, by) => {
      const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / (px * 0.17)));
      for (let i = 0; i < n; i++) {
        const a = (i + 0.2) / n, b = (i + 0.8) / n;
        c.moveTo(ax + (bx - ax) * a + dx * px, ay + (by - ay) * a + dy * px);
        c.lineTo(ax + (bx - ax) * b + dx * px, ay + (by - ay) * b + dy * px);
      }
    });
    c.stroke();
  };
  stitches("rgba(0,0,0,.5)", 0.05, 0.012, 0.012);
  stitches(thread, 0.042, 0, 0);
  stitches(mix(thread, "#ffffff", 0.35), 0.014, -0.006, -0.006);
}
