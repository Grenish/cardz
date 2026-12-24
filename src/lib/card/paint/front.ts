import { faceSize, initialsOf, mix, readableOn, SHORT, type CardDesign } from "../design";
import { DISPLAY, MONO, TEXT, type Type } from "../fonts";
import { outlinePath, TEAR } from "../outline";
import { code39 } from "./code39";
import { hero, layStock, small } from "./finish";
import { treatedPhoto } from "./images";
import { BUSY, patternArt, type Clear } from "./patterns";
import { FLAT, Press, type Ctx } from "./press";
import { boundsOf, drawBlock, drawLine, fit, setType, widthOf, type Block } from "./type";

const M = 78;
/** Face units in a centimetre. */
const PER_CM = SHORT / 5.4;
type Box = { x: number; y: number; w: number; h: number };

type Job = {
  p: Press;
  d: CardDesign;
  w: number;
  h: number;
  /** First usable y: clears the punched slot when there is a lanyard. */
  top: number;
  name: string;
  initials: string;
  contact: string[];
  display: Type;
  text: Type;
  seed: number;
  /** Ink that is guaranteed to read on the stock. */
  quiet: string;
  /** Areas printed solid, right to the edge of the card, and the colour that reads on each. */
  floods: { box: Box; on: string }[];
};

/** Print methods that come out in the colour they are given. Foils and lasers bring their own. */
const KEEPS_COLOUR: ReadonlySet<string> = new Set(["ink", "raised", "press"]);

/**
 * `how`: "bold" uses the card's print method, "plain" is always ink. "under" is for patterns that
 * type is set over: the card's method, unless that would bring them up as strong as the type.
 */
function pattern(j: Job, box: Box, color: string, how: "bold" | "under" | "plain" = "bold", clear: Clear[] = []) {
  const art = patternArt(j.d.pattern, box.w, box.h, j.seed, clear.map(([x, y, w, h]) => [x - box.x, y - box.y, w, h] as const));
  if (!art) return;
  const clip = new Path2D();
  clip.rect(box.x, box.y, box.w, box.h);
  const draw = (c: Ctx) => {
    c.translate(box.x, box.y);
    if (art.mode === "fill") return c.fill(art.path);
    c.lineWidth = art.width;
    c.lineJoin = "round";
    c.stroke(art.path);
  };
  const foil = how === "bold" || (how === "under" && KEEPS_COLOUR.has(j.d.print));
  j.p.clip(clip, () => (foil ? hero(j.p, j.d, color, draw, true) : small(j.p, j.d, color, draw)));
}

function flood(j: Job, box: Box, color: string) {
  small(j.p, j.d, color, (c) => c.fillRect(box.x, box.y, box.w, box.h));
}

/** The window a photo, or the initials standing in for it, is seen through. */
function windowFor(j: Job, box: Box, radius: number): { path: Path2D; box: Box } {
  const { crop } = j.d;
  const path = new Path2D();
  let { x, y, w, h } = box;
  if (crop === "circle") {
    const s = Math.min(w, h);
    x += (w - s) / 2; y += (h - s) / 2; w = h = s;
    path.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
  } else if (crop === "arch") {
    // Tall enough for the arch to read as one.
    const s = Math.min(w, h * 0.82);
    x += (w - s) / 2; w = s;
    path.roundRect(x, y, w, h, [w / 2, w / 2, radius, radius]);
  } else if (crop === "leaf") {
    const r = Math.min(w, h) * 0.42;
    path.roundRect(x, y, w, h, [r, radius * 0.5, r, radius * 0.5]);
  } else path.roundRect(x, y, w, h, radius);
  return { path, box: { x, y, w, h } };
}

function picture(j: Job, path: Path2D, box: Box): boolean {
  const { d, p } = j;
  const pic = d.photo ? treatedPhoto(d.photo, box.w * p.k, box.h * p.k, d.tone, [d.accent, d.stock]) : null;
  if (!pic) return false;
  p.clip(path, () => {
    p.mark((c) => c.fillRect(box.x, box.y, box.w, box.h), "#888888", { h: FLAT, r: 104, m: 0 });
    p.color.drawImage(pic, box.x, box.y, box.w, box.h);
  });
  return true;
}

function photo(j: Job, box: Box, radius: number): boolean {
  const win = windowFor(j, box, radius);
  return picture(j, win.path, win.box);
}

/** Fill the card, or a full-width part of it, with one ink, and remember it for the border. */
function floodEdge(j: Job, box: Box, color: string) {
  flood(j, box, color);
  j.floods.push({ box, on: readableOn(color) });
}

/** A printed border that keeps an even distance from the card's edge, whatever its shape. */
function border(j: Job) {
  const { d, p, w, h } = j;
  if (d.border === "none") return;
  const at = (inset: number) => new Path2D(outlinePath(w, h, d.shape, d.corner, PER_CM, inset));
  const draw = (c: Ctx) => {
    c.lineJoin = "round";
    switch (d.border) {
      case "line": c.lineWidth = 6; c.stroke(at(34)); break;
      case "double": c.lineWidth = 9; c.stroke(at(28)); c.lineWidth = 3; c.stroke(at(44)); break;
      case "band": {
        const ring = new Path2D();
        ring.rect(-50, -50, w + 100, h + 100);
        ring.addPath(at(30));
        c.fill(ring, "evenodd");
        break;
      }
      case "stitch": c.lineWidth = 7; c.lineCap = "round"; c.setLineDash([25, 20]); c.stroke(at(34)); break;
      case "corners": {
        const i = 40, l = 118;
        c.lineWidth = 8;
        c.lineCap = "round";
        c.beginPath();
        for (const [x, y, sx, sy] of [[i, i, 1, 1], [w - i, i, -1, 1], [w - i, h - i, -1, -1], [i, h - i, 1, -1]]) {
          c.moveTo(x, y + sy * l); c.lineTo(x, y); c.lineTo(x + sx * l, y);
        }
        c.stroke();
      }
    }
  };
  const part = (add: (c: Path2D) => void, color: string, rule?: CanvasFillRule) => {
    const clip = new Path2D();
    add(clip);
    for (const c of [p.color, p.surf]) { c.save(); c.clip(clip, rule); }
    hero(p, d, color, draw, true);
    for (const c of [p.color, p.surf]) c.restore();
  };
  const box = (c: Path2D, b: Box) => c.rect(b.x - 60, b.y - 60, b.w + 60 + (b.x + b.w >= w - 1 ? 60 : 0), b.h + 60 + (b.y + b.h >= h - 1 ? 60 : 0));
  if (!j.floods.length) return hero(p, d, d.accent, draw, true);
  // Where it crosses a solid area it changes colour, so it never disappears into it.
  for (const f of j.floods) part((c) => box(c, f.box), f.on);
  part((c) => { c.rect(-80, -80, w + 160, h + 160); for (const f of j.floods) box(c, f.box); }, d.accent, "evenodd");
}

function stack(j: Job, lines: string[], x: number, bottom: number, size: number, maxW: number, color: string, align: CanvasTextAlign = "left") {
  const lead = size * j.text.lead, type = bold(j.text, 580);
  small(j.p, j.d, color, (c) =>
    lines.forEach((l, i) => drawLine(c, l, type, size, x, bottom - (lines.length - 1 - i) * lead, maxW, align)));
  return bottom - lines.length * lead;
}

const bold = (t: Type, weight = 700): Type => ({ ...t, weight });

/** Where a line of type will land, for patterns to steer round. */
const lineAt = (text: string, f: Type, size: number, x: number, y: number, maxW: number): Clear =>
  [x - 10, y - size * 0.86, Math.min(maxW, widthOf(text, f) * size) + 20, size * 1.2];
const blockAt = (b: Block, f: Type, x: number, y: number): Clear =>
  [x - 10, y - 10, Math.max(0, ...b.lines.map((l) => widthOf(l, f) * b.size)) + 20, b.height + 30];

/** How far the tails of the last line reach past the room a line of small type below it allows for. */
const tails = (b: Block, f: Type) => (b.lines.length ? Math.max(0, boundsOf(b.lines[b.lines.length - 1], f).down * b.size - 30) : 0);

const layouts: Record<CardDesign["layout"], (j: Job) => void> = {
  badge(j) {
    const { d, p, w, h, top } = j;
    const wide = d.landscape;
    const panel: Box = wide ? { x: 0, y: 0, w: w * 0.4, h } : { x: 0, y: 0, w, h: h * 0.47 };
    floodEdge(j, panel, d.accent);
    const on = readableOn(d.accent);
    const b = fit(d.fields.company, bold(j.text), panel.w - M * 2, 200, 60, 2);
    // Line work can run behind the company name; solid shapes would swallow it.
    const from = BUSY.has(d.pattern) && d.fields.company ? (wide ? M : top) + b.height + 56 : 0;
    pattern(j, { ...panel, y: from, h: panel.h - from }, mix(d.accent, on, 0.42), "bold", d.fields.company ? [blockAt(b, bold(j.text), M, wide ? M : top)] : []);
    if (d.fields.company) {
      small(p, d, on, (c) => drawBlock(c, { ...b, lead: b.size * 1.1 }, bold(j.text), M, wide ? M : top));
    }
    const x = wide ? panel.w + M : M;
    const cw = w - x - M;
    let foot = h - M + 6;
    if (j.contact.length) foot = stack(j, j.contact, x, foot, 42, cw, j.quiet) - 6;
    const y0 = wide ? top + 10 : panel.h + M;
    const roleH = d.fields.role ? 86 + (j.display.caps ? 0 : 34) : 0;
    const n = fit(j.name, j.display, cw, foot - y0 - roleH - 20, wide ? 210 : 250, 3);
    hero(p, d, d.ink, (c) => drawBlock(c, n, j.display, x, y0));
    if (d.fields.role) small(p, d, d.ink, (c) => drawLine(c, d.fields.role, bold(j.text, 600), 50, x, y0 + n.height + tails(n, j.display) + 78, cw));
  },

  monogram(j) {
    const { d, p, w, h, top } = j;
    pattern(j, { x: 0, y: 0, w, h }, mix(d.stock, d.accent, BUSY.has(d.pattern) ? 0.16 : 0.5), "plain", [[M, d.landscape ? M : top, w * (d.landscape ? 0.42 : 0.8), h * (d.landscape ? 0.5 : 0.24)]]);
    const text = j.display.caps ? j.initials.toUpperCase() : j.initials;
    if (text) {
      const b = boundsOf(text, j.display);
      const ink = b.right - b.left, hairline = d.face === "bodoni" || d.face === "limelight";
      // Let the letters run off the bottom edge: cropped type reads bigger than the card.
      const size = Math.min((w * (d.landscape ? 0.62 : 1.02)) / ink, (h * 0.86) / b.up);
      const x = d.landscape ? w - ink * size - b.left * size + M * 0.2 : (w - ink * size) / 2 - b.left * size;
      hero(p, d, d.accent, (c) => {
        setType(c, j.display, size);
        c.textAlign = "left";
        // Without its foot a fine-lined L is an I, so letters that stand on a hairline keep it.
        c.fillText(text, x, hairline && /[ELZ]/i.test(text) ? h - 58 : h + size * 0.045);
      });
    }
    const cw = d.landscape ? w * 0.42 : w - M * 2;
    const n = fit(j.name, bold(j.text), cw, 240, 78, 2);
    small(p, d, d.ink, (c) => drawBlock(c, { ...n, lead: n.size * 1.08 }, bold(j.text), M, d.landscape ? M : top));
    const lines = [[d.fields.role, d.fields.company].filter(Boolean).join(", "), ...j.contact].filter(Boolean);
    const y = (d.landscape ? M : top) + n.height * 1.06 + 62;
    small(p, d, j.quiet, (c) => lines.forEach((l, i) => drawLine(c, l, bold(j.text, 580), 41, M, y + i * 56, cw)));
  },

  portrait(j) {
    const { d, p, w, h, top } = j;
    const wide = d.landscape;
    const box: Box = wide
      // Stops short of the punched slot in the middle of the top edge.
      ? { x: M, y: M, w: w * (d.lanyard.on ? 0.335 : 0.36), h: h - M * 2 }
      : { x: M, y: d.lanyard.on ? top - 6 : M, w: w - M * 2, h: h * 0.52 };
    if (!photo(j, box, 26)) {
      const win = windowFor(j, box, 26), b = win.box;
      p.clip(win.path, () => {
        flood(j, b, d.accent);
        pattern(j, b, mix(d.accent, readableOn(d.accent), 0.3), "plain");
        const t = fit(j.initials, j.display, b.w * 0.74, b.h * 0.6, 640, 1);
        hero(p, d, readableOn(d.accent), (c) => drawBlock(c, t, j.display, b.x + b.w / 2, b.y + (b.h - t.height) / 2, "center"));
      });
    }
    const x = wide ? box.x + box.w + M * 0.9 : M;
    const cw = w - x - M;
    let foot = h - M + 6;
    if (j.contact.length) foot = stack(j, j.contact, x, foot, 40, cw, j.quiet) - 4;
    const sub = [d.fields.role, d.fields.company].filter(Boolean).join(", ");
    const y0 = wide ? top + 8 : box.y + box.h + 62;
    const b = fit(j.name, j.display, cw, foot - y0 - (sub ? 84 : 0) - 14, wide ? 170 : 150, 2);
    hero(p, d, d.ink, (c) => drawBlock(c, b, j.display, x, y0));
    if (sub) small(p, d, d.ink, (c) => drawLine(c, sub, bold(j.text, 600), 43, x, y0 + b.height + 70, cw));
  },

  /** The photo, or the accent colour, fills the card and the name sits over it. */
  poster(j) {
    const { d, p, w, h, top } = j;
    const all: Box = { x: 0, y: 0, w, h };
    const full = new Path2D();
    full.rect(0, 0, w, h);
    const has = picture(j, full, all);
    const on = has ? "#ffffff" : readableOn(d.accent);
    const cw = w - M * 2, y0 = d.landscape && !d.lanyard.on ? M : top;
    const lines = j.contact.length, foot = h - M + 4 - (lines ? lines * 40 * j.text.lead + 14 : 0), roleH = d.fields.role ? 78 : 0;
    const b = fit(j.name, j.display, cw, h * (d.landscape ? 0.42 : 0.36), d.landscape ? 300 : 290, 3);
    const nameY = foot - roleH - (roleH || lines ? tails(b, j.display) : 0) - b.height;
    if (has) {
      j.floods.push({ box: all, on });
      const shade = mix(d.accent, "#0a0b0d", 0.72);
      const g = p.color.createLinearGradient(0, h * (d.landscape ? 0.18 : 0.38), 0, h);
      g.addColorStop(0, `${shade}00`);
      g.addColorStop(0.55, `${shade}b0`);
      g.addColorStop(1, `${shade}f2`);
      p.color.fillStyle = g;
      p.color.fillRect(0, 0, w, h);
      if (d.fields.company) {
        const t = p.color.createLinearGradient(0, 0, 0, top + 150);
        t.addColorStop(0, `${shade}a8`);
        t.addColorStop(1, `${shade}00`);
        p.color.fillStyle = t;
        p.color.fillRect(0, 0, w, top + 150);
      }
    } else {
      floodEdge(j, all, d.accent);
      const solid = BUSY.has(d.pattern) && d.pattern !== "terrazzo" && d.pattern !== "stars";
      // Solid patterns keep between the company and the name, or go quietly behind both if there's
      // no room there. Scattered ones part around them.
      const from = solid && d.fields.company ? y0 + 74 : 0, room = nameY - 60 - from, own = solid && room > h * 0.24;
      pattern(j, own ? { x: 0, y: from, w, h: room } : { x: 0, y: 0, w, h }, mix(d.accent, on, solid && !own ? 0.12 : 0.34), own ? "bold" : "under",
        [[0, nameY - 24, w, h - nameY + 24], ...(d.fields.company ? [lineAt(d.fields.company, bold(j.text), 52, M, y0 + 36, cw)] : [])]);
    }
    if (lines) stack(j, j.contact, M, h - M + 4, 40, cw, on);
    if (d.fields.role) small(p, d, on, (c) => drawLine(c, d.fields.role, bold(j.text, 650), 50, M, foot, cw));
    hero(p, d, on, (c) => drawBlock(c, b, j.display, M, nameY));
    if (d.fields.company) small(p, d, on, (c) => drawLine(c, d.fields.company, bold(j.text), 52, M, y0 + 36, cw));
  },

  /** One word to a line, each as wide as the card. */
  stack(j) {
    const { d, p, w, h, top } = j;
    const wide = d.landscape, cw = w - M * 2;
    pattern(j, { x: 0, y: 0, w, h }, mix(d.stock, d.accent, BUSY.has(d.pattern) ? 0.13 : 0.34), "plain");
    const head = [d.fields.company, d.fields.role].filter(Boolean);
    let y = (wide && !d.lanyard.on ? M : top) + 6;
    if (wide) {
      // Either side of the slot, rather than under it.
      const half = cw / 2 - 170;
      if (head[0]) small(p, d, d.ink, (c) => drawLine(c, head[0], bold(j.text), 42, M, M + 34, half));
      if (head[1]) small(p, d, d.ink, (c) => drawLine(c, head[1], bold(j.text, 580), 42, w - M, M + 34, half, "right"));
      y = head.length || d.lanyard.on ? M + 84 : M;
    } else {
      head.forEach((l, i) => small(p, d, d.ink, (c) => drawLine(c, l, bold(j.text, i ? 580 : 700), 44, M, y + 34 + i * 58, cw)));
      y += head.length ? head.length * 58 + 26 : 0;
    }
    let foot = h - M + 6;
    if (j.contact.length) {
      if (wide) {
        small(p, d, j.quiet, (c) => drawLine(c, j.contact.join("    "), bold(j.text, 580), 37, M, foot, cw));
        foot -= 74;
      } else foot = stack(j, j.contact, M, foot, 40, cw, j.quiet) - 4;
    }
    const f = j.display, src = f.caps ? j.name.toUpperCase() : j.name;
    const words = src.trim().split(/\s+/).filter(Boolean).slice(0, wide ? 3 : 5);
    if (!words.length) return;
    const gap = 26, room = foot - y - gap * (words.length - 1);
    const cut = words.map((t) => { const b = boundsOf(t, f), low = Math.max(0, b.down); return { t, b, up: b.up, low, size: cw / Math.max(0.2, b.right - b.left) }; });
    // Letters are drawn to their own height, so each line fills its band exactly.
    const tall = cut.reduce((v, l) => v + (l.up + l.low) * l.size, 0);
    const squeeze = Math.min(1, room / tall);
    hero(p, d, d.ink, (c) => {
      let at = y + Math.max(0, room - tall * squeeze) * (wide ? 0.5 : 1);
      c.textAlign = "left";
      cut.forEach((l, i) => {
        const size = l.size * squeeze;
        setType(c, f, size);
        // Too tall to fill the width, the lines step across from one side to the other instead.
        const step = cut.length > 1 ? (cw * (1 - squeeze) * i) / (cut.length - 1) : 0;
        c.fillText(l.t, M + step - l.b.left * size, at + l.up * size);
        at += (l.up + l.low) * size + gap;
      });
    });
  },

  /** Admit one: a printed main part, a line of holes, and a stub with a barcode of the name. */
  ticket(j) {
    const { d, p, w, h, top } = j;
    const wide = d.landscape, on = readableOn(d.accent);
    const main: Box = wide ? { x: 0, y: 0, w: w * TEAR, h } : { x: 0, y: 0, w, h: h * TEAR };
    floodEdge(j, main, d.accent);
    const cw = main.w - M * 2, y0 = wide && !d.lanyard.on ? M : top;
    const roleH = d.fields.role ? 84 : 0;
    const b = fit(j.name, j.display, cw, main.h - M - roleH - y0 - (d.fields.company ? 110 : 20), wide ? 300 : 290, 4);
    const nameY = main.h - M + 4 - roleH - (roleH ? tails(b, j.display) : 0) - b.height;
    pattern(j, main, mix(d.accent, on, BUSY.has(d.pattern) ? 0.15 : 0.32), "under", [
      blockAt(b, j.display, M, nameY),
      ...(d.fields.role ? [lineAt(d.fields.role, bold(j.text, 620), 50, M, main.h - M + 4, cw)] : []),
      ...(d.fields.company ? [lineAt(d.fields.company, bold(j.text), 58, M, y0 + 42, cw)] : []),
    ]);
    if (d.fields.company) small(p, d, on, (c) => drawLine(c, d.fields.company, bold(j.text), 58, M, y0 + 42, wide && d.lanyard.on ? cw * 0.94 : cw));
    if (d.fields.role) small(p, d, on, (c) => drawLine(c, d.fields.role, bold(j.text, 620), 50, M, main.h - M + 4, cw));
    hero(p, d, on, (c) => drawBlock(c, b, j.display, M, nameY));

    // Pin-holes along the tear.
    const holes = (c: Ctx) => {
      c.beginPath();
      for (let t = 78; t < (wide ? h : w) - 70; t += 34) { const x = wide ? main.w : t, y = wide ? t : main.h; c.moveTo(x + 7, y); c.arc(x, y, 7, 0, 7); }
      c.fill();
    };
    p.mark(holes, mix(d.accent, "#000000", 0.62), { h: FLAT, r: 236, m: 0 });
    p.relief(holes, -96, 4);

    const stub: Box = wide ? { x: main.w + 56, y: M, w: w - main.w - 56 - M, h: h - M * 2 } : { x: M, y: main.h + 62, w: w - M * 2, h: h - main.h - 62 - M };
    const code = code39(initialsOf(d.fields) ? `${j.initials} ${j.name}`.slice(0, 22) : j.name.slice(0, 22));
    const run = wide ? stub.h : stub.w, unit = run / code.total, tall = wide ? 108 : 128;
    small(p, d, d.ink, (c) => {
      c.beginPath();
      // A sideways ticket carries its barcode along the short edge.
      for (const [a, bw] of code.bars) { if (wide) c.rect(w - M - tall + 10, stub.y + a * unit, tall, bw * unit); else c.rect(stub.x + a * unit, h - M - tall + 10, bw * unit, tall); }
      c.fill();
    });
    if (wide) {
      const cw2 = stub.w - tall - 26;
      const lines = j.contact.length ? j.contact : [j.name];
      // Turned on its side with the barcode, so long addresses have the whole height to run along.
      small(p, d, d.ink, (c) => {
        c.translate(stub.x, h - M);
        c.rotate(-Math.PI / 2);
        const size = Math.min(39, cw2 / lines.length / 1.36);
        lines.forEach((l, i) => drawLine(c, l, bold(j.text, 580), size, 0, size * (0.86 + i * 1.36), stub.h));
      });
    } else {
      const lines = j.contact.slice(0, 4), size = Math.min(41, (stub.h - tall - 22) / Math.max(1, lines.length) / 1.3);
      small(p, d, d.ink, (c) => lines.forEach((l, i) => drawLine(c, l, bold(j.text, 580), size, stub.x, stub.y + size * (0.84 + i * 1.3), stub.w)));
    }
  },

  spine(j) {
    const { d, p, w, h, top } = j;
    pattern(j, d.landscape ? { x: 0, y: 0, w, h: h * 0.6 } : { x: w * 0.56, y: 0, w: w * 0.44, h: h * 0.66 }, mix(d.stock, d.accent, 0.62));
    const side = [d.fields.role, d.fields.company, ...j.contact].filter(Boolean);
    if (d.landscape) {
      const b = fit(j.name, j.display, w - M * 2, h * 0.5, 420, 1);
      const y = h - M - b.height;
      hero(p, d, d.ink, (c) => drawBlock(c, b, j.display, M, y));
      small(p, d, d.ink, (c) => side.forEach((l, i) => drawLine(c, l, i ? j.text : bold(j.text), 42, M, top + 30 + i * 58, w * 0.5)));
      return;
    }
    // Reading upward along the left edge, like a book on a shelf.
    const y0 = d.lanyard.on ? top - 20 : M;
    const b = fit(j.name, j.display, h - y0 - M, w * 0.5, 460, 2);
    hero(p, d, d.ink, (c) => {
      c.translate(M, h - M);
      c.rotate(-Math.PI / 2);
      drawBlock(c, b, j.display, 0, 0);
    });
    const x = M + b.height + 58;
    stack(j, side, x, h - M, 39, w - x - 56, d.ink);
  },

  calling(j) {
    const { d, p, w, h, top } = j;
    const c0 = w / 2;
    pattern(j, { x: 0, y: 0, w, h }, mix(d.stock, d.accent, 0.3), "plain");
    hero(p, d, d.accent, (c) => {
      c.lineWidth = 3;
      c.strokeRect(46, 46, w - 92, h - 92);
      c.lineWidth = 9;
      c.strokeRect(62, 62, w - 124, h - 124);
    }, true);
    const mid = h * (d.landscape ? 0.36 : 0.36);
    const R = d.landscape ? 104 : 168;
    const cy = Math.max(top + R + 24, mid);
    const m = fit(j.initials, j.display, R * 1.24, R * 0.86, 230, 1);
    hero(p, d, d.accent, (c) => {
      c.lineWidth = 5;
      c.beginPath();
      c.arc(c0, cy, R, 0, 7);
      c.stroke();
      drawBlock(c, m, j.display, c0, cy - m.height / 2, "center");
    });
    const cw = w - 220;
    const y0 = cy + R + (d.landscape ? 62 : 120);
    const b = fit(j.name, j.display, cw, d.landscape ? 110 : 280, d.landscape ? 104 : 132, d.landscape ? 1 : 2);
    hero(p, d, d.ink, (c) => drawBlock(c, b, j.display, c0, y0, "center"));
    const sub = [d.fields.role, d.fields.company].filter(Boolean);
    small(p, d, d.ink, (c) => sub.forEach((l, i) => drawLine(c, l, j.text, 42, c0, y0 + b.height + 80 + i * 58, cw, "center")));
    if (d.landscape) small(p, d, j.quiet, (c) => drawLine(c, j.contact.join("    "), bold(j.text, 580), 37, c0, h - 112, cw, "center"));
    else stack(j, j.contact, c0, h - 132, 39, cw, j.quiet, "center");
  },

  pass(j) {
    const { d, p, w, h, top } = j;
    const head = d.lanyard.on ? top + 96 : 190;
    pattern(j, { x: 0, y: head, w, h: h - head }, mix(d.stock, d.accent, BUSY.has(d.pattern) ? 0.14 : 0.26), "under");
    floodEdge(j, { x: 0, y: 0, w, h: head }, d.accent);
    const on = readableOn(d.accent);
    small(p, d, on, (c) => drawLine(c, d.fields.company || "Pass", bold(j.text), 62, M, head - 46, w - M * 2));

    const wide = d.landscape;
    const id: Box = wide ? { x: M, y: head + 56, w: 330, h: 420 } : { x: w - M - 300, y: head + 60, w: 300, h: 380 };
    const has = photo(j, id, 14);
    if (!has && j.initials) {
      const t = fit(j.initials, j.display, id.w, id.h * 0.6, 330, 1);
      hero(p, d, d.accent, (c) => drawBlock(c, t, j.display, id.x + (wide ? 0 : id.w), id.y, wide ? "left" : "right"));
    }
    const rows = ([["Name", j.name], ["Role", d.fields.role], ["Note", d.fields.extra], ["Email", d.fields.email], ["Phone", d.fields.phone], ["Web", d.fields.website]] as const)
      .filter(([, v]) => v);
    const x = wide ? id.x + id.w + 70 : M;
    const mrz = h - (wide ? 86 : 104);
    const y0 = head + (wide ? 56 : 60);
    const step = Math.min(wide ? 126 : 158, (mrz - 70 - y0) / Math.max(rows.length, 1));
    rows.forEach(([label, value], i) => {
      const y = y0 + i * step;
      const beside = !wide && y < id.y + (has ? id.h : id.h * 0.62) ? id.w + 40 : 0;
      const cw = w - x - M - beside;
      small(p, d, j.quiet, (c) => drawLine(c, label, j.text, 27, x, y + 26, cw));
      const big = i === 0;
      const draw = (c: Ctx) => drawLine(c, value, bold(j.text, big ? 750 : 600), big ? 62 : 46, x, y + (big ? 88 : 78), cw);
      if (big) hero(p, d, d.ink, draw);
      else small(p, d, d.ink, draw);
    });
    // Machine-readable strip, spelled from the holder's own name.
    const code = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "<");
    const strip = `${code(d.fields.company || "CARDZ")}<<${code(j.name)}`.padEnd(wide ? 52 : 34, "<").slice(0, wide ? 52 : 34);
    const size = (w - M * 2) / widthOf(strip, MONO);
    small(p, d, d.ink, (c) => {
      c.fillRect(M, mrz - size * 1.9, w - M * 2, 3);
      drawLine(c, strip, MONO, size, M, mrz + 10, w);
    });
  },
};

export class FrontPainter {
  readonly press: Press;

  constructor(d: CardDesign, texShort: number) {
    const { w, h } = faceSize(d);
    this.press = new Press(w, h, texShort);
  }

  paint(d: CardDesign) {
    const p = this.press;
    layStock(p, d.finish, d.stock, d.blend, d.stock2);
    const f = d.fields;
    const name = f.name.trim() || (f.initials || f.company ? "" : "Your name");
    const job: Job = {
      p, d, w: p.w, h: p.h,
      top: d.lanyard.on ? 178 : M,
      name,
      initials: initialsOf(f) || (name === "Your name" ? "YN" : ""),
      contact: [f.extra, f.email, f.phone, f.website].map((s) => s.trim()).filter(Boolean),
      display: DISPLAY[d.face], text: TEXT[d.face],
      seed: d.seed,
      // Shiny stock already lifts the ink with its reflections; soften small print only on matt.
      quiet: d.finish === "cotton" || d.finish === "soft" ? mix(d.ink, d.stock, 0.14) : d.ink,
      floods: [],
    };
    layouts[d.layout](job);
    border(job);
  }
}
