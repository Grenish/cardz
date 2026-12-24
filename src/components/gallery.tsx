"use client";

import Link from "next/link";
import { useState } from "react";
import type { CardRecord } from "@/lib/card/design";
import { wallPath } from "@/lib/site";
import { Header } from "./header";
import { SoonLink } from "./soon-link";
import { Wall } from "./wall";
import s from "./gallery.module.css";

export function Sides({ backs, onChange }: { backs: boolean; onChange: (b: boolean) => void }) {
  return (
    <fieldset className={s.sides}>
      <legend className="sr">Which side of the cards to show</legend>
      {([[false, "Fronts"], [true, "Backs"]] as const).map(([v, label]) => (
        <label key={label} className={s.side}>
          <input type="radio" name="side" className="sr" checked={backs === v} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Gallery({ cards, next, page }: { page: number; cards: CardRecord[]; next: string | null }) {
  const [backs, setBacks] = useState(false);
  return (
    <>
      <Header><Sides backs={backs} onChange={setBacks} /></Header>
      <main className={s.gallery}>
        <Wall cards={cards} next={page === 1 ? next : null} backs={backs} lead={<Lead page={page} />} />
        {(next || page > 1) && (
          <nav aria-label="Wall pages" className={s.pages}>
            {page > 1 && <Link href={wallPath(page - 1)} rel="prev">Newer cards</Link>}
            <span aria-current="page">Page {page}</span>
            {next && <Link href={wallPath(page + 1)} rel="next">Older cards</Link>}
          </nav>
        )}
      </main>
    </>
  );
}

export function Lead({ page = 1 }: { page?: number }) {
  return (
    <div className={s.lead}>
      <h1 className={s.title}>{page === 1 ? <>Every card has a&nbsp;back.</> : <>Card wall, page {page}</>}</h1>
      <div className={s.foot}>
        <p className={s.text}>The front says who you are. The back is yours to draw on. Turn the wall over to see what people left there.</p>
        <SoonLink href="/make" className="btn">Make your card</SoonLink>
      </div>
    </div>
  );
}

export function Mine({ cards }: { cards: CardRecord[] }) {
  const [backs, setBacks] = useState(false);
  return (
    <>
      <Header>{cards.length > 0 && <Sides backs={backs} onChange={setBacks} />}</Header>
      <main>
        <h1 className="sr">My cards</h1>
        {cards.length ? <Wall cards={cards} next={null} backs={backs} /> : (
          <div className={s.empty}>
            <h2 className={s.emptyTitle}>You haven&rsquo;t published a card yet</h2>
            <p className={s.text}>Cards you publish from this browser are kept here, ready to edit or take down.</p>
            <SoonLink href="/make" className="btn">Make a card</SoonLink>
          </div>
        )}
      </main>
    </>
  );
}
