"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CardDesign, CardRecord, Shot } from "@/lib/card/design";
import { flatPoster } from "@/lib/card/flat";
import { prepare } from "@/lib/card/paint";
import { shotsFor, titleOf } from "@/lib/card/shots";
import { Icon } from "../icons";
import { useStudio, writeDraft } from "../store";
import { forget } from "../wall-memory";
import { Choice } from "./controls";
import s from "./publish.module.css";

type Capture = (w: number, h: number, back: boolean, type?: "image/jpeg" | "image/png") => string | null;

/** Take the picture that goes with the card's link, or draw a flat one where there's no 3D to photograph. */
async function picture(design: CardDesign, shot: Shot | null): Promise<string | null> {
  if (shot) try {
    await prepare(design);
    return await (await import("@/lib/gl/shots")).shoot(design, shot);
  } catch (e) { console.warn("Couldn't photograph the card", e); }
  return flatPoster(design);
}

export function Publish({ card, capture, onClose }: { card?: CardRecord; capture: Capture | null; onClose: () => void }) {
  const design = useStudio((x) => x.design);
  const [listed, setListed] = useState(card?.listed ?? true);
  const [state, setState] = useState<"ask" | "sending" | "done">("ask");
  const [error, setError] = useState("");
  const [id, setId] = useState(card?.id ?? "");
  const [copied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [first] = useState(design), [shots] = useState(() => (capture ? shotsFor(design) : []));
  const [turn, setTurn] = useState(0);
  // `url` is null when there's no picture to be had, and undefined while one is being taken.
  const [taken, setTaken] = useState<{ turn: number; url: string | null }>();
  const url = taken?.turn === turn ? taken.url : undefined;
  const taking = useRef<Promise<string | null>>(null);
  const f = design.fields;
  const nameless = !(f.name.trim() || f.initials.trim() || f.company.trim());
  const shows = [f.email && "email", f.phone && "phone number"].filter(Boolean).join(" and ");

  // Next keeps the page you left mounted but hidden. A modal still open in there would
  // leave the next page unclickable, so close it on the way out.
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  useEffect(() => {
    if (nameless) return;
    let live = true;
    const p = (taking.current = picture(first, shots[turn % shots.length] ?? null));
    p.then((url) => { if (live) setTaken({ turn, url }); });
    return () => { live = false; };
  }, [first, shots, turn, nameless]);
  const another = () => {
    setTurn(turn + 1);
    // Remembered with the card, so saving it again later keeps the picture they chose.
    useStudio.setState({ design: { ...design, shot: shots[(turn + 1) % shots.length] } });
  };

  const send = async () => {
    setState("sending");
    setError("");
    try {
      const poster = (await taking.current) ?? null;
      const r = await fetch(card ? `/api/cards/${card.id}` : "/api/cards", {
        method: card ? "PUT" : "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ design, listed, poster }),
      });
      const body = await r.json().catch(() => null);
      // Past its own size limit the host answers before we can, and without a message.
      if (!r.ok) throw new Error(body?.error ?? (r.status === 413 ? "This card is too heavy. Remove a picture and try again." : "The card didn't go through. Try again."));
      setId(body.id);
      if (!card) writeDraft(null);
      forget();
      setState("done");
    } catch (e) {
      setError(e instanceof TypeError ? "You seem to be offline. Your draft is safe; try again when you're back." : (e as Error).message);
      setState("ask");
    }
  };
  const save = (href: string | null | undefined, name: string) => { if (href) Object.assign(document.createElement("a"), { href, download: name }).click(); };
  const link = id && typeof location !== "undefined" ? `${location.origin}/c/${id}` : "";

  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="pub" onClose={(e) => { if (!e.currentTarget.open) onClose(); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className={s.body}>
        <button className={s.close} aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        {state !== "done" ? (
          <>
            <h2 id="pub" className={s.title}>{card ? "Save changes" : "Publish card"}</h2>
            {nameless ? <p className={s.text}>Add a name, initials or company under Details first, so people know whose card it is.</p> : (
              <>
                <Choice legend="Who can see it" columns={2} value={listed ? "wall" : "link"} options={["wall", "link"] as const}
                  label={(v) => (v === "wall" ? "On the wall" : "Link only")} onChange={(v) => setListed(v === "wall")} />
                <p className={s.text}>
                  {listed ? "Anyone browsing Cardz can see it, and search engines can find it." : "Only people with the link can see it."}
                  {shows && ` Your ${shows} will be readable on the card.`}
                </p>
              </>
            )}
            {!nameless && url !== null && (
              <figure className={s.shot}>
                {/* eslint-disable-next-line @next/next/no-img-element -- drawn in this browser a moment ago */}
                <div className={s.print} aria-busy={!url}>{taken?.url && <img src={taken.url} width={1200} height={630} alt={`${titleOf(design)}'s card, as it looks when the link is shared`} />}</div>
                <figcaption>
                  <span>How your link looks when shared</span>
                  {shots.length > 1 && <button className={s.again} disabled={!url || state === "sending"} onClick={another}><Icon name="dice" size={18} />Try another</button>}
                </figcaption>
              </figure>
            )}
            {error && <p role="alert" className={s.error}>{error}</p>}
            <button className="btn" disabled={nameless || state === "sending"} onClick={send}>
              {state === "sending" ? (card ? "Saving" : "Publishing") : card ? "Save changes" : "Publish card"}
            </button>
            {capture && <div className={s.saves} role="group" aria-label="Save as an image">
              <button className="btn line" onClick={() => save(capture(1600, 2000, false, "image/png"), "card-front.png")}><Icon name="down" size={18} />Front</button>
              <button className="btn line" onClick={() => save(capture(1600, 2000, true, "image/png"), "card-back.png")}><Icon name="down" size={18} />Back</button>
              {!nameless && <button className="btn line" disabled={!url} onClick={() => save(url, "card-link.jpg")}><Icon name="down" size={18} />Picture</button>}
            </div>}
          </>
        ) : (
          <>
            <h2 id="pub" className={s.title}>{card ? "Changes saved" : "Card published"}</h2>
            <p className={s.text}>{listed ? "It's on the wall now." : "It's live for anyone with the link."} You can edit it later from this browser, under My cards.</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn in this browser a moment ago */}
            {taken?.url && <div className={s.print}><img src={taken.url} width={1200} height={630} alt="" /></div>}
            <div className={s.link}>
              <span>{link}</span>
              <button className="btn line" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setError("Couldn't copy. Select the link instead."); } }}>{copied ? "Copied" : "Copy"}</button>
            </div>
            {error && <p role="alert" className={s.error}>{error}</p>}
            <div className={s.split}>
              <Link href={`/c/${id}`} className="btn">View card</Link>
              <Link href="/" className="btn line">Go to the wall</Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
