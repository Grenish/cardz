"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { readableOnScene, type CardDesign, type CardRecord } from "@/lib/card/design";
import type { WallStage } from "@/lib/gl/wall-stage";
import { FlatCard } from "./flat-card";
import { keep, recall } from "./wall-memory";
import s from "./wall.module.css";

type Props = { cards: CardRecord[]; next: string | null; backs: boolean; lead?: React.ReactNode };

export function Wall({ cards: first, next: firstNext, backs, lead }: Props) {
  const [before] = useState(() => recall(first));
  const [cards, setCards] = useState(() => (before ? [...first, ...before.more] : first));
  const [next, setNext] = useState(before ? before.next : firstNext);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const [flat, setFlat] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<WallStage | null>(null);
  const tiles = useRef(new Map<string, HTMLElement>());
  const latest = useRef({ cards, backs });

  const sync = useCallback(() => {
    stage.current?.sync(latest.current.cards.flatMap((c) => {
      const el = tiles.current.get(c.id);
      return el ? [{ id: c.id, design: c.design, el }] : [];
    }));
  }, []);

  useEffect(() => {
    let gone = false;
    // The 3D code loads after the page is readable and clickable.
    import("@/lib/gl/wall-stage").then(async ({ WallStage: Stage }) => {
      const { hasWebGL } = await import("@/lib/gl/renderer");
      if (gone || !root.current) return;
      if (!hasWebGL()) return setFlat(true);
      stage.current = new Stage(root.current);
      stage.current.showBacks(latest.current.backs);
      sync();
    });
    return () => {
      gone = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [sync]);

  useEffect(() => { latest.current.cards = cards; sync(); }, [cards, sync]);
  useEffect(() => { if (cards.length > first.length) keep(first, cards.slice(first.length), next); }, [cards, first, next]);
  useEffect(() => { latest.current.backs = backs; stage.current?.showBacks(backs); }, [backs]);

  const more = useCallback(async () => {
    if (!next || status === "loading") return;
    setStatus("loading");
    try {
      const r = await fetch(`/api/cards?cursor=${encodeURIComponent(next)}`);
      if (!r.ok) throw new Error();
      const page: { cards: CardRecord[]; next: string | null } = await r.json();
      setCards((c) => { const have = new Set(c.map((x) => x.id)); return [...c, ...page.cards.filter((x) => !have.has(x.id))]; });
      setNext(page.next);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }, [next, status]);

  const tail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tail.current || !next || status !== "idle") return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: "900px" });
    io.observe(tail.current);
    return () => io.disconnect();
  }, [more, next, status]);

  return (
    <>
      <div className={s.wall} ref={root}>
        <ul className={s.grid}>
          {lead && <li className={s.lead}>{lead}</li>}
          {cards.map((c) => (
            <Tile key={c.id} card={c} backs={backs} flat={flat}
              hold={(el) => { if (el) tiles.current.set(c.id, el); else tiles.current.delete(c.id); }}
              onHover={(x, y) => stage.current?.hover(c.id, x, y)} />
          ))}
        </ul>
      </div>
      <div ref={tail} className={s.tail} aria-live="polite">
        {status === "loading" && "Loading more cards"}
        {status === "failed" && <>Couldn&rsquo;t load more cards. <button className={s.retry} onClick={more}>Try again</button></>}
      </div>
    </>
  );
}

function Tile({ card, backs, flat, hold, onHover }: {
  card: CardRecord; backs: boolean; flat: boolean; hold: (el: HTMLElement | null) => void; onHover: (x: number, y: number) => void;
}) {
  const d: CardDesign = card.design;
  const name = d.fields.name || d.fields.company || d.fields.initials;
  const sub = [d.fields.role, d.fields.company !== name ? d.fields.company : ""].filter(Boolean).join(", ");
  return (
    <li className={s.tile} data-scene={d.scene} ref={hold} style={{ backgroundColor: d.backdrop, color: readableOnScene(d, "bottom") }}>
      <Link
        href={`/c/${card.id}`} className={s.hit}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          onHover(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
        }}
        onPointerLeave={() => onHover(0, 0)}
      >
        {flat && <FlatCard design={d} back={backs} px={360} className={d.landscape ? s.flatWide : s.flat} />}
        <span className={s.name}>{name}</span>
        {sub && <span className={s.sub}>{sub}</span>}
        {card.sample && <span className={s.tag}>Sample</span>}
        {!card.listed && <span className={s.tag}>Link only</span>}
      </Link>
    </li>
  );
}
