"use client";

import { useEffect, useRef } from "react";
import { mix, readableOn, type Border, type CardDesign, type Metal, type Pattern, type Pen, type Shape, type StrapPattern } from "@/lib/card/design";
import { outlinePath } from "@/lib/card/outline";
import { patternArt } from "@/lib/card/paint/patterns";
import { drawInk } from "@/lib/card/paint/pens";
import { paintStrap } from "@/lib/card/paint/strap";
import s from "./panels.module.css";

/*
 * Small pictures of each option, drawn by the same code that prints the card.
 */

export function PatternSample({ kind, stock, accent, seed }: { kind: Pattern; stock: string; accent: string; seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, c = el.getContext("2d")!;
    el.width = 220; el.height = 140;
    c.fillStyle = stock;
    c.fillRect(0, 0, 220, 140);
    // A crop at about half the card's scale, so the detail reads.
    const k = 0.29, art = patternArt(kind, 220 / k, 140 / k, seed);
    if (!art) return;
    c.scale(k, k);
    c.fillStyle = c.strokeStyle = accent;
    c.lineWidth = Math.max(art.width, 5);
    if (art.mode === "fill") c.fill(art.path); else c.stroke(art.path);
  }, [kind, stock, accent, seed]);
  return <canvas ref={ref} className={s.sample} style={{ aspectRatio: "11 / 7" }} aria-hidden="true" />;
}

export function StrapSample({ kind, l }: { kind: StrapPattern; l: CardDesign["lanyard"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { color, color2 } = l;
  useEffect(() => {
    paintStrap(ref.current!, { ...l, color, color2, pattern: kind, width: "regular", text: "ABC" }, "ABC", 64);
    // Only the look matters here, not which join or clip is on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, color, color2]);
  return <canvas ref={ref} className={s.strapSample} aria-hidden="true" />;
}

export function PenSample({ kind, color, dark, paper }: { kind: Pen; color: string; dark: boolean; paper: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, c = el.getContext("2d")!, W = 220, H = 92;
    el.width = W; el.height = H;
    c.fillStyle = paper;
    c.fillRect(0, 0, W, H);
    const pts: number[] = [];
    for (let i = 0; i <= 44; i++) { const t = i / 44; pts.push(Math.round(26 + t * 168), Math.round(48 + Math.sin(t * 9.4) * 21 * (1 - t * 0.35))); }
    const size = { fine: 5, pencil: 6, marker: 13, brush: 17, crayon: 15, highlighter: 32, spray: 34, neon: 9, glitter: 10, gold: 8, silver: 8, rainbow: 8 }[kind];
    drawInk(c, { id: "", t: "stroke", pen: kind, color, size, pts }, 1, dark);
    if (kind === "rainbow") {
      // The gel splits light by angle on the card; here it can only be hinted at.
      const g = c.createLinearGradient(20, 0, 200, 0);
      ["#ff6b8b", "#ffc14d", "#c8f05a", "#4fe0c0", "#5aa8ff", "#c07bff"].forEach((x, i) => g.addColorStop(i / 5, x));
      c.globalCompositeOperation = "source-atop";
      drawInk(c, { id: "", t: "stroke", pen: kind, color, size, pts }, 1, dark);
      c.globalCompositeOperation = "multiply";
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
  }, [kind, color, dark, paper]);
  return <canvas ref={ref} className={s.sample} style={{ aspectRatio: "220 / 92" }} aria-hidden="true" />;
}

const BOX = { w: 100, h: 64 };
/** The top left corner of the card, close enough to see how it is cut or printed. */
export function EdgeSample({ d, shape = d.shape, border = "none" }: { d: CardDesign; shape?: Shape; border?: Border }) {
  const whole = shape === "ticket";
  const w = whole ? 96 : 150, h = whole ? 58 : 120, per = whole ? 11.5 : 22;
  const path = (inset: number) => outlinePath(w, h, shape, Math.max(d.corner, border === "none" ? 0.45 : 0), per, inset);
  const line = d.accent === d.stock ? d.ink : d.accent;
  return (
    <svg className={s.edge} viewBox={`0 0 ${BOX.w} ${BOX.h}`} style={{ background: mix(d.stock, readableOn(d.stock), 0.16) }} aria-hidden="true">
      <g transform={whole ? "translate(2 3)" : "translate(14 12)"} fill="none" stroke={line}>
        <path d={path(0)} fill={d.stock} stroke="none" />
        {border === "line" && <path d={path(5)} strokeWidth="1.5" />}
        {border === "double" && <><path d={path(4)} strokeWidth="2" /><path d={path(7.5)} strokeWidth="0.8" /></>}
        {border === "band" && <path d={`${path(-1)}${path(5)}`} fill={line} fillRule="evenodd" stroke="none" />}
        {border === "stitch" && <path d={path(5)} strokeWidth="1.5" strokeDasharray="5 3.5" strokeLinecap="round" />}
        {border === "corners" && <path d="M6 26V6h20" strokeWidth="1.8" strokeLinecap="round" />}
      </g>
    </svg>
  );
}

const BALL: Record<Metal, string> = {
  steel: "#fff, #c3c7cd 45%, #6e737b", black: "#9a9da5, #3a3d44 45%, #0f1013", white: "#fff, #eceeef 55%, #b9bdc2", brass: "#fff0c0, #dcae55 45%, #7d5716",
  copper: "#ffdcc8, #d98e69 45%, #78402a", rose: "#ffe9e0, #eab4a3 45%, #96604f", red: "#ff9aa0, #cf2230 45%, #64060f", blue: "#a9c8ff, #2566d8 45%, #0a2660",
  slick: "#ffe9a8, #ff7ac8 32%, #6a6cf0 58%, #2fd0b0 80%, #1b3a4a",
};
export const MetalSample = ({ kind }: { kind: Metal }) => (
  <span className={s.ball} style={{ background: `radial-gradient(circle at 34% 28%, ${BALL[kind]})` }} aria-hidden="true" />
);
