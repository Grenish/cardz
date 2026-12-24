"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { faceSize, luminance, SHORT, type Pen, type Placed, type Stroke } from "@/lib/card/design";
import { outlinePath } from "@/lib/card/outline";
import { drawPlaced, extent } from "@/lib/card/paint/back";
import { drawInk } from "@/lib/card/paint/pens";
import { Press } from "@/lib/card/paint/press";
import type { Rect } from "@/lib/gl/studio-stage";
import { Icon } from "../icons";
import { newId, useStudio } from "../store";
import s from "./overlay.module.css";

type Pt = { x: number; y: number };
/** Pens that are broader than their thickness setting says. */
const BROAD: Partial<Record<Pen, number>> = { highlighter: 3, spray: 2.6, brush: 1.7, crayon: 1.3 };

/** Distance from a point to a polyline stored as flat pairs. */
function near(pts: number[], p: Pt, reach: number): boolean {
  for (let i = 0; i < pts.length; i += 2) {
    const j = Math.min(i + 2, pts.length - 2);
    const ax = pts[i], ay = pts[i + 1], dx = pts[j] - ax, dy = pts[j + 1] - ay;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t) < reach) return true;
  }
  return false;
}
function inside(it: Placed, p: Pt): boolean {
  const a = (-it.rot * Math.PI) / 180, dx = p.x - it.x, dy = p.y - it.y;
  const { w, h } = extent(it);
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(x) < w / 2 + 14 && Math.abs(y) < h / 2 + 14;
}

/** Lets the painter draw a lifted sticker straight onto a screen canvas. */
function screenPress(ctx: CanvasRenderingContext2D, w: number, h: number, k: number): Press {
  const none = document.createElement("canvas");
  none.width = none.height = 1;
  return Object.assign(Object.create(Press.prototype), { color: ctx, surf: none.getContext("2d"), w, h, k }) as Press;
}

/**
 * Sits exactly over the flat card. The stroke under your finger is drawn here on
 * a small 2D canvas with no 3D work, then pressed into the card when you let go.
 */
export function Overlay({ rect, onLift }: { rect: Rect; onLift: (id: string | null) => void }) {
  const { design, tool, pen, selected, ui, addItem, setItem, removeItems } = useStudio();
  const { w, h } = faceSize(design);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Placed | null>(null);
  const px = rect.w / w;
  const items = design.back.items;
  const chosen = useMemo(() => {
    const it = items.find((i) => i.id === selected);
    return it && it.t !== "stroke" ? it : null;
  }, [items, selected]);
  const shown = held ?? chosen;

  const ctx = () => {
    const el = canvas.current!;
    const r = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(rect.w * r), H = Math.round(rect.h * r);
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
    const c = el.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.setTransform(W / w, 0, 0, H / h, 0, 0);
    return { c, k: W / w };
  };

  // A picked-up sticker floats on this canvas until it is put down.
  useEffect(() => {
    if (!held) return;
    const { c, k } = ctx();
    c.save();
    c.shadowColor = "rgba(0,0,0,.3)";
    c.shadowBlur = 26 * k;
    c.shadowOffsetY = 16 * k;
    drawPlaced(screenPress(c, w, h, k), held);
    c.restore();
  });

  const wipe = () => ctx();
  const toCard = (e: { clientX: number; clientY: number }): Pt => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };

  const follow = (e: React.PointerEvent, move: (e: PointerEvent) => void, done: (cancelled: boolean) => void) => {
    const el = e.currentTarget as HTMLElement;
    const id = e.pointerId;
    el.setPointerCapture(id);
    const m = (ev: PointerEvent) => { if (ev.pointerId === id) move(ev); };
    const u = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      el.removeEventListener("pointermove", m);
      el.removeEventListener("pointerup", u);
      el.removeEventListener("pointercancel", u);
      done(ev.type === "pointercancel");
    };
    el.addEventListener("pointermove", m);
    el.addEventListener("pointerup", u);
    el.addEventListener("pointercancel", u);
  };

  const draw = (e: React.PointerEvent) => {
    // The pen may run off the edge, but there's no use recording how far it went.
    const nib = (ev: { clientX: number; clientY: number }): Pt => {
      const q = toCard(ev);
      return { x: Math.max(-60, Math.min(w + 60, q.x)), y: Math.max(-60, Math.min(h + 60, q.y)) };
    };
    const first = nib(e);
    const st: Stroke = {
      id: newId(), t: "stroke", pen: pen.kind, color: pen.color,
      size: Math.min(160, pen.size * (BROAD[pen.kind] ?? 1)), pts: [Math.round(first.x), Math.round(first.y)],
    };
    let raf = 0;
    const paint = () => {
      raf = 0;
      const { c, k } = ctx();
      drawInk(c, st, k, luminance(design.back.color) < 0.16, true);
    };
    paint();
    follow(e, (ev) => {
      for (const p of ev.getCoalescedEvents?.() ?? [ev]) {
        const q = nib(p), n = st.pts.length;
        if (Math.hypot(q.x - st.pts[n - 2], q.y - st.pts[n - 1]) < 2.5 || n >= 5990) continue;
        st.pts.push(Math.round(q.x), Math.round(q.y));
      }
      raf ||= requestAnimationFrame(paint);
    }, (cancelled) => {
      cancelAnimationFrame(raf);
      if (cancelled) return void wipe();
      // A tap leaves a dot.
      if (st.pts.length === 2) st.pts.push(st.pts[0] + 1, st.pts[1] + 1);
      addItem(st);
      // Hold the live ink one more frame, until the card has taken it.
      requestAnimationFrame(() => requestAnimationFrame(wipe));
    });
  };

  const erase = (e: React.PointerEvent) => {
    const key = `erase:${newId()}`;
    const rub = (p: Pt) => {
      const hit = useStudio.getState().design.back.items.filter((i) => i.t === "stroke" && near(i.pts, p, i.size / 2 + 20));
      if (hit.length) removeItems(hit.map((i) => i.id), key);
    };
    rub(toCard(e));
    follow(e, (ev) => rub(toCard(ev)), () => {});
  };

  const hold = (it: Placed, e: React.PointerEvent, change: (ev: PointerEvent) => Partial<Placed>) => {
    let last: Placed = it, moved = false;
    follow(e, (ev) => {
      if (!moved) { moved = true; onLift(it.id); }
      last = { ...it, ...change(ev) } as Placed;
      setHeld(last);
    }, (cancelled) => {
      onLift(null);
      if (moved && !cancelled) setItem(it.id, { x: last.x, y: last.y, size: last.size, rot: last.rot });
      setHeld(null);
      requestAnimationFrame(() => requestAnimationFrame(wipe));
    });
  };

  const place = (e: React.PointerEvent) => {
    const p = toCard(e);
    const it = [...items].reverse().find((i): i is Placed => i.t !== "stroke" && inside(i, p));
    ui({ selected: it?.id ?? null });
    if (!it) return;
    if (it.t === "note" && tool !== "text") ui({ tool: "text" });
    if (it.t !== "note" && tool !== "stickers") ui({ tool: "stickers" });
    hold(it, e, (ev) => {
      const q = toCard(ev);
      return { x: Math.max(0, Math.min(w, it.x + q.x - p.x)), y: Math.max(0, Math.min(h, it.y + q.y - p.y)) };
    });
  };

  /** One corner both turns and scales, the way you'd twist a sticker with your fingers. */
  const twist = (e: React.PointerEvent) => {
    if (!chosen) return;
    e.stopPropagation();
    const p = toCard(e);
    const a0 = Math.atan2(p.y - chosen.y, p.x - chosen.x), d0 = Math.hypot(p.x - chosen.x, p.y - chosen.y);
    hold(chosen, e, (ev) => {
      const q = toCard(ev);
      const max = chosen.t === "note" ? 600 : 1500, min = chosen.t === "note" ? 24 : 90;
      const size = Math.max(min, Math.min(max, (chosen.size * Math.hypot(q.x - chosen.x, q.y - chosen.y)) / d0));
      let rot = chosen.rot + ((Math.atan2(q.y - chosen.y, q.x - chosen.x) - a0) * 180) / Math.PI;
      rot = ((((rot + 180) % 360) + 360) % 360) - 180;
      // Settle on square when close to it.
      if (Math.abs(rot % 90) < 3 || Math.abs(rot % 90) > 87) rot = Math.round(rot / 90) * 90;
      return { size: Math.round(size), rot: Math.round(rot * 10) / 10 };
    });
  };

  const keys = (e: React.KeyboardEvent) => {
    if (!chosen) return;
    const step = e.shiftKey ? 40 : 8;
    const go: Record<string, Partial<Placed>> = {
      ArrowLeft: { x: chosen.x - step }, ArrowRight: { x: chosen.x + step }, ArrowUp: { y: chosen.y - step }, ArrowDown: { y: chosen.y + step },
      "[": { rot: chosen.rot - 5 }, "]": { rot: chosen.rot + 5 },
      "+": { size: chosen.size * 1.06 }, "=": { size: chosen.size * 1.06 }, "-": { size: chosen.size / 1.06 },
    };
    if (go[e.key]) { e.preventDefault(); setItem(chosen.id, go[e.key], `key:${chosen.id}`); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeItems([chosen.id]); }
    else if (e.key === "Escape") ui({ selected: null });
  };

  const down = (e: React.PointerEvent) => {
    if (e.button) return;
    e.preventDefault();
    if (tool === "draw") draw(e);
    else if (tool === "erase") erase(e);
    else place(e);
  };

  const size = shown && extent(shown);
  // Keeps wet ink inside the card, whatever its shape.
  const { shape, corner } = design;
  const edge = useMemo(() => outlinePath(rect.w, rect.h, shape, corner, (rect.w * SHORT) / 5.4 / w, 0, true), [rect.w, rect.h, shape, corner, w]);
  return (
    <div ref={box} className={s.overlay} data-tool={tool} style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} onPointerDown={down}>
      <canvas ref={canvas} className={s.live} style={{ clipPath: held ? undefined : `path("${edge}")` }} aria-hidden="true" />
      {shown && size && (tool === "stickers" || tool === "text") && (
        <div
          className={s.frame} tabIndex={0} role="group" onKeyDown={keys}
          aria-label="Selected item. Arrow keys move it, brackets turn it, plus and minus resize it, Delete removes it."
          style={{ width: size.w * px + 16, height: size.h * px + 16, transform: `translate(${shown.x * px}px, ${shown.y * px}px) translate(-50%, -50%) rotate(${shown.rot}deg)` }}
        >
          <button className={s.kill} aria-label="Remove" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeItems([shown.id])}><Icon name="close" size={15} /></button>
          <span className={s.twist} onPointerDown={twist} aria-hidden="true"><Icon name="size" size={15} /></span>
        </div>
      )}
    </div>
  );
}
