"use client";

import { create } from "zustand";
import { complete, DEFAULT_DESIGN, faceSize, type BackItem, type CardDesign, type Fields, type Hand, type Pen, type Placed, type Slip } from "@/lib/card/design";

export type Tab = "details" | "card" | "back" | "lanyard" | "backdrop";
/** The Card tab is long enough to need parts of its own. */
export type CardPart = "layout" | "material" | "colour" | "type" | "pattern";
export type BackTool = "draw" | "erase" | "stickers" | "text";

type State = {
  design: CardDesign;
  past: CardDesign[];
  future: CardDesign[];
  tab: Tab;
  part: CardPart;
  tool: BackTool;
  selected: string | null;
  pen: { kind: Pen; color: string; size: number };
  hand: { hand: Hand; color: string; slip: Slip; slipColor?: string };
  /** Edits sharing a key within a moment become one undo step. */
  edit: (f: (d: CardDesign) => CardDesign, key?: string) => void;
  patch: (p: Partial<CardDesign>, key?: string) => void;
  field: (k: keyof Fields, v: string) => void;
  strap: (p: Partial<CardDesign["lanyard"]>, key?: string) => void;
  back: (p: Partial<CardDesign["back"]>, key?: string) => void;
  turn: (landscape: boolean) => void;
  addItem: (it: BackItem) => void;
  setItem: (id: string, p: Partial<Placed>, key?: string) => void;
  removeItems: (ids: string[], key?: string) => void;
  raise: (id: string) => void;
  undo: () => void;
  redo: () => void;
  load: (d: CardDesign) => void;
  ui: (p: Partial<Pick<State, "tab" | "part" | "tool" | "selected" | "pen" | "hand">>) => void;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Keep a sticker or note on the card and within the sizes a card can be saved with. */
function settle(it: Placed, d: CardDesign): Placed {
  const { w, h } = faceSize(d), note = it.t === "note";
  return {
    ...it, x: clamp(it.x, 0, w), y: clamp(it.y, 0, h),
    size: clamp(it.size, note ? 24 : 90, note ? 600 : it.t === "qr" ? 1000 : 1500),
    rot: ((((it.rot + 180) % 360) + 360) % 360) - 180,
  };
}

/**
 * Turn the card upright or sideways. Stickers and text keep their relative spot, so none
 * end up off the card; the drawing moves as one piece. Turning back undoes it exactly.
 */
function reorient(d: CardDesign, landscape: boolean): CardDesign {
  if (d.landscape === landscape) return d;
  const a = faceSize(d), b = faceSize({ ...d, landscape });
  const dx = (b.w - a.w) / 2, dy = (b.h - a.h) / 2;
  const items = d.back.items.map((i): BackItem => i.t === "stroke"
    ? { ...i, pts: i.pts.map((v, k) => v + (k % 2 ? dy : dx)) }
    : { ...i, x: (i.x * b.w) / a.w, y: (i.y * b.h) / a.h });
  return { ...d, landscape, back: { ...d.back, items } };
}

let lastKey = "", lastAt = 0;
const LIMIT = 120;

export const useStudio = create<State>((set, get) => ({
  design: DEFAULT_DESIGN,
  past: [],
  future: [],
  tab: "details",
  part: "layout",
  tool: "draw",
  selected: null,
  pen: { kind: "marker", color: "#17191c", size: 16 },
  hand: { hand: "caveat", color: "#17191c", slip: "none" },

  edit: (f, key = "") =>
    set((s) => {
      const design = f(s.design);
      if (design === s.design) return s;
      const now = Date.now();
      const merge = !!key && key === lastKey && now - lastAt < 900 && s.past.length > 0;
      lastKey = key;
      lastAt = now;
      return { design, future: [], past: merge ? s.past : [...s.past.slice(-LIMIT), s.design] };
    }),
  patch: (p, key) => get().edit((d) => ({ ...d, ...p }), key),
  field: (k, v) => get().edit((d) => ({ ...d, fields: { ...d.fields, [k]: v } }), `field:${k}`),
  strap: (p, key) => get().edit((d) => ({ ...d, lanyard: { ...d.lanyard, ...p } }), key),
  back: (p, key) => get().edit((d) => ({ ...d, back: { ...d.back, ...p } }), key),
  turn: (landscape) => get().edit((d) => reorient(d, landscape)),
  addItem: (it) => get().edit((d) => ({ ...d, back: { ...d.back, items: [...d.back.items, it] } })),
  setItem: (id, p, key) =>
    get().edit((d) => ({ ...d, back: { ...d.back, items: d.back.items.map((i) => (i.id === id && i.t !== "stroke" ? settle({ ...i, ...p } as Placed, d) : i)) } }), key),
  removeItems: (ids, key) => {
    get().edit((d) => ({ ...d, back: { ...d.back, items: d.back.items.filter((i) => !ids.includes(i.id)) } }), key);
    if (ids.includes(get().selected ?? "")) set({ selected: null });
  },
  raise: (id) =>
    get().edit((d) => {
      const it = d.back.items.find((i) => i.id === id);
      return it ? { ...d, back: { ...d.back, items: [...d.back.items.filter((i) => i !== it), it] } } : d;
    }),
  undo: () => {
    lastKey = "";
    set((s) => (s.past.length ? { design: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.design, ...s.future], selected: null } : s));
  },
  redo: () => {
    lastKey = "";
    set((s) => (s.future.length ? { design: s.future[0], past: [...s.past, s.design], future: s.future.slice(1), selected: null } : s));
  },
  load: (design) => { lastKey = ""; set({ design, past: [], future: [], selected: null, tab: "details", tool: "draw" }); },
  ui: (p) => set(p),
}));

const DRAFT = "cardz:draft";
export function readDraft(): CardDesign | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
    return d?.v === 1 && d.fields && d.back?.items && d.lanyard ? complete(d) : null;
  } catch { return null; }
}
export function writeDraft(d: CardDesign | null) {
  try {
    if (d) localStorage.setItem(DRAFT, JSON.stringify(d));
    else localStorage.removeItem(DRAFT);
  } catch { /* storage full or blocked: the card still works, it just isn't kept */ }
}
export const newId = () => Math.random().toString(36).slice(2, 10);
