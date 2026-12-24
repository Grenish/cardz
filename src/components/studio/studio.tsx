"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_DESIGN, randomSeed, readableOnScene, type CardRecord } from "@/lib/card/design";
import { dress, PRESETS } from "@/lib/card/presets";
import { surprise } from "@/lib/card/surprise";
import type { Rect, StudioStage, View } from "@/lib/gl/studio-stage";
import { ExportDialog } from "../export-dialog";
import { FlatCard } from "../flat-card";
import { Icon } from "../icons";
import { readDraft, useStudio, writeDraft, type Tab } from "../store";
import { Overlay } from "./overlay";
import { BackdropPanel, BackPanel, CardPanel, DetailsPanel, LanyardPanel } from "./panels";
import { Publish } from "./publish";
import s from "./studio.module.css";

const TABS: { id: Tab; label: string; view: View; Panel: () => React.ReactNode }[] = [
  { id: "details", label: "Details", view: "hang", Panel: DetailsPanel },
  { id: "card", label: "Card", view: "close", Panel: CardPanel },
  { id: "back", label: "Back", view: "draw", Panel: BackPanel },
  { id: "lanyard", label: "Lanyard", view: "strap", Panel: LanyardPanel },
  { id: "backdrop", label: "Backdrop", view: "hang", Panel: BackdropPanel },
];

export function Studio({ card }: { card?: CardRecord }) {
  const { design, tab, part, past, future, undo, redo, ui, load, edit } = useStudio();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const stage = useRef<StudioStage | null>(null);
  const lifted = useRef<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const loaded = useRef(false);

  // Start from the card being edited, else the unfinished draft, else a blank.
  useEffect(() => {
    load(card ? card.design : (readDraft() ?? { ...DEFAULT_DESIGN, seed: randomSeed() }));
    loaded.current = true;
    const look = card ? undefined : PRESETS[new URLSearchParams(location.search).get("start") ?? ""];
    if (!look) return;
    // One undo away from the draft that was here, and only once: a reload mustn't redo it over later edits.
    edit((d) => dress(d, look));
    writeDraft(useStudio.getState().design);
    history.replaceState(null, "", "/make");
  }, [card, load, edit]);

  useEffect(() => {
    if (card || !loaded.current || design === DEFAULT_DESIGN) return;
    const t = setTimeout(() => writeDraft(design), 400);
    return () => clearTimeout(t);
  }, [design, card]);

  useEffect(() => {
    let gone = false;
    let ro: ResizeObserver | null = null;
    import("@/lib/gl/studio-stage").then(async ({ StudioStage: Stage }) => {
      const { hasWebGL } = await import("@/lib/gl/renderer");
      if (gone || !root.current) return;
      if (!hasWebGL()) { setFlat(true); return setReady(true); }
      const st = new Stage(root.current, { drop: true });
      stage.current = st;
      st.onRect = setRect;
      st.onReady = () => setReady(true);
      const inset = () => {
        // A last resize can be reported while the page is being torn down.
        if (!panel.current || !root.current) return;
        const p = panel.current.getBoundingClientRect(), r = root.current.getBoundingClientRect();
        const side = p.height > r.height * 0.8;
        st.setInsets(side ? { top: 64, right: r.right - p.left, bottom: 24, left: 0 } : { top: 60, right: 0, bottom: r.bottom - p.top + 8, left: 0 });
      };
      ro = new ResizeObserver(inset);
      ro.observe(panel.current!);
      ro.observe(root.current);
      inset();
      st.setDesign(useStudio.getState().design);
      const now = useStudio.getState().tab;
      st.setView(TABS.find((t) => t.id === now)!.view);
      st.face(now === "back");
    });
    return () => { gone = true; ro?.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, []);

  useEffect(() => { stage.current?.setDesign(design, lifted.current); }, [design]);
  useEffect(() => {
    stage.current?.setView(TABS.find((t) => t.id === tab)!.view);
    stage.current?.face(tab === "back");
    panel.current?.querySelector("[data-scroll]")?.scrollTo(0, 0);
  }, [tab]);
  useEffect(() => { panel.current?.querySelector("[data-scroll]")?.scrollTo(0, 0); }, [part]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      const el = e.target as HTMLElement;
      // Leave native undo alone while typing.
      if (el.matches("textarea, input:not([type=radio]):not([type=range]):not([type=checkbox]):not([type=color])")) return;
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const current = TABS.find((t) => t.id === tab)!;
  // Without WebGL the card is a plain picture. The back editor still works; it just
  // needs telling where that picture is.
  const sheet = tab === "back" && flat;
  useEffect(() => {
    const el = root.current, pic = el?.querySelector("canvas");
    if (!sheet || !el || !pic) return;
    const ro = new ResizeObserver(() => {
      const a = el.getBoundingClientRect(), b = pic.getBoundingClientRect();
      setRect({ x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height });
    });
    ro.observe(pic);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sheet, design.landscape]);

  const [raised, setRaised] = useState<string | null>(null);
  const shown = useMemo(() => (raised ? { ...design, back: { ...design.back, items: design.back.items.filter((i) => i.id !== raised) } } : design), [design, raised]);
  const lift = (id: string | null) => {
    if (flat) setRaised(id);
    lifted.current = id;
    stage.current?.setDesign(useStudio.getState().design, id);
  };

  return (
    <main className={s.page} style={{ backgroundColor: design.backdrop }}>
      <h1 className="sr">{card ? "Edit your card" : "Make a card"}</h1>
      <div className={s.stage} ref={root}>
        {flat && <FlatCard design={shown} back={tab === "back"} px={720} className={s.flat} />}
        {rect && tab === "back" && <Overlay rect={rect} onLift={lift} />}
      </div>
      <header className={s.top} style={{ color: readableOnScene(design, "top") }}>
        <Link href="/" className={s.mark}>Cardz</Link>
        <div className={s.history}>
          <button className={s.pill} onClick={() => edit(surprise)}><Icon name="dice" /><span>Surprise me</span></button>
          <button className={s.round} onClick={undo} disabled={!past.length} aria-label="Undo"><Icon name="undo" /></button>
          <button className={s.round} onClick={redo} disabled={!future.length} aria-label="Redo"><Icon name="redo" /></button>
          {tab !== "back" && <button className={s.round} onClick={() => stage.current?.flip()} aria-label="Turn the card over"><Icon name="turn" /></button>}
        </div>
      </header>
      <div className={s.panel} ref={panel}>
        <div className={s.tabs} role="tablist" aria-label="Card parts" onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          const i = (TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length;
          ui({ tab: TABS[i].id });
          (e.currentTarget.children[i] as HTMLElement).focus();
        }}>
          {TABS.map((t) => (
            <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={t.id === tab} aria-controls="panel" tabIndex={t.id === tab ? 0 : -1}
              className={s.tab} onClick={() => ui({ tab: t.id })}>{t.label}</button>
          ))}
        </div>
        <div className={s.scroll} data-scroll role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}><current.Panel /></div>
        <div className={s.foot}>
          <button className="btn line" disabled={!ready} onClick={() => setExporting(true)}><Icon name="cube" size={18} />Export 3D</button>
          <button className="btn" disabled={!ready} onClick={() => setPublishing(true)}>{card ? "Save changes" : "Publish card"}</button>
        </div>
      </div>
      {exporting && <ExportDialog design={design} onClose={() => setExporting(false)} />}
      {publishing && <Publish card={card} onClose={() => setPublishing(false)} capture={flat ? null : (w, h, back, type) => stage.current?.capture(w, h, back, type) ?? null} />}
    </main>
  );
}
