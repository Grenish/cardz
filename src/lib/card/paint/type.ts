import { fontString, type Type } from "../fonts";
import type { Ctx } from "./press";

let measurer: Ctx | null = null;
const meas = () => (measurer ??= document.createElement("canvas").getContext("2d")!);

export function setType(c: Ctx, f: Type, size: number) {
  c.font = fontString(f, size);
  if ("letterSpacing" in c) c.letterSpacing = `${f.track * size}px`;
  c.textBaseline = "alphabetic";
}

/** Advance width at size 1. */
export function widthOf(text: string, f: Type): number {
  const c = meas();
  setType(c, f, 100);
  return c.measureText(text).width / 100;
}

/** Cap height and side bearings at size 1, for optical alignment. */
export function boundsOf(text: string, f: Type) {
  const c = meas();
  setType(c, f, 200);
  const m = c.measureText(text);
  return {
    left: -m.actualBoundingBoxLeft / 200, right: m.actualBoundingBoxRight / 200,
    up: m.actualBoundingBoxAscent / 200, down: m.actualBoundingBoxDescent / 200, width: m.width / 200,
  };
}

export type Block = { lines: string[]; size: number; lead: number; height: number; cap: number };

/** Type sizes step down a scale instead of sliding, so a name doesn't shrink a little with every letter typed. */
const STEP = 1.17;

/**
 * Break `text` into at most `maxLines` lines so it can be set as large as the
 * box allows. Names are short, so trying every break is cheap and exact.
 */
export function fit(text: string, f: Type, maxW: number, maxH: number, maxSize: number, maxLines: number): Block {
  const source = f.caps ? text.toUpperCase() : text;
  const words = source.trim().split(/\s+/).filter(Boolean).slice(0, 9);
  const cap = boundsOf("H", f).up;
  if (!words.length) return { lines: [], size: 0, lead: 0, height: 0, cap: 0 };
  let best: { lines: string[]; size: number } = { lines: [words.join(" ")], size: 0 };
  const gaps = words.length - 1;
  for (let mask = 0; mask < 1 << gaps; mask++) {
    const lines: string[] = [words[0]];
    for (let i = 0; i < gaps; i++) {
      if (mask & (1 << i)) lines.push(words[i + 1]);
      else lines[lines.length - 1] += ` ${words[i + 1]}`;
    }
    if (lines.length > maxLines) continue;
    const widest = Math.max(...lines.map((l) => widthOf(l, f)));
    const size = Math.min(maxSize, maxW / widest, maxH / (cap + (lines.length - 1) * f.lead));
    if (size > best.size * 1.04) best = { lines, size };
  }
  best.size = maxSize / STEP ** Math.ceil(Math.log(maxSize / best.size) / Math.log(STEP) - 1e-6);
  const lead = best.size * f.lead;
  return { ...best, lead, cap: cap * best.size, height: cap * best.size + (best.lines.length - 1) * lead };
}

/** Draw a fitted block with its first cap line at `y`. */
export function drawBlock(c: Ctx, b: Block, f: Type, x: number, y: number, align: CanvasTextAlign = "left") {
  if (!b.lines.length) return;
  setType(c, f, b.size);
  c.textAlign = align;
  b.lines.forEach((l, i) => {
    // Pull the first letter's side bearing back to the margin.
    const nudge = align === "left" ? boundsOf(l, f).left * b.size : 0;
    c.fillText(l, x - nudge, y + b.cap + i * b.lead);
  });
}

/** One line, shrunk to `maxW` if needed. Baseline at `y`. */
export function drawLine(c: Ctx, text: string, f: Type, size: number, x: number, y: number, maxW: number, align: CanvasTextAlign = "left") {
  if (!text) return;
  const w = widthOf(text, f) * size;
  setType(c, f, w > maxW ? (size * maxW) / w : size);
  c.textAlign = align;
  c.fillText(text, x, y);
}
