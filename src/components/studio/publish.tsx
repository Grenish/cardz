"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CardRecord } from "@/lib/card/design";
import { Icon } from "../icons";
import { useStudio, writeDraft } from "../store";
import { Choice } from "./controls";
import s from "./publish.module.css";

type Capture = (w: number, h: number, back: boolean, type?: "image/jpeg" | "image/png") => string | null;


export function Publish({ card, capture, onClose }: { card?: CardRecord; capture: Capture | null; onClose: () => void }) {
  const design = useStudio((x) => x.design);
  const [listed, setListed] = useState(card?.listed ?? true);
  const [state, setState] = useState<"ask" | "sending" | "done">("ask");
  const [error, setError] = useState("");
  const [id, setId] = useState(card?.id ?? "");
  const [copied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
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

  const send = async () => {
    setState("sending");
    setError("");
    try {
      const poster = capture?.(1200, 630, false) ?? null;
      const r = await fetch(card ? `/api/cards/${card.id}` : "/api/cards", {
        method: card ? "PUT" : "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ design, listed, poster }),
      });
      const body = await r.json().catch(() => null);
      if (!r.ok) throw new Error(body?.error ?? "The card didn't go through. Try again.");
      setId(body.id);
      if (!card) writeDraft(null);
      setState("done");
    } catch (e) {
      setError(e instanceof TypeError ? "You seem to be offline. Your draft is safe; try again when you're back." : (e as Error).message);
      setState("ask");
    }
  };
  const save = (back: boolean) => {
    const url = capture?.(1600, 2000, back, "image/png");
    if (url) Object.assign(document.createElement("a"), { href: url, download: `card-${back ? "back" : "front"}.png` }).click();
  };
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
                  {listed ? "Anyone browsing Cardz can see it." : "Only people with the link can see it."}
                  {shows && ` Your ${shows} will be readable on the card.`}
                </p>
              </>
            )}
            {error && <p role="alert" className={s.error}>{error}</p>}
            <button className="btn" disabled={nameless || state === "sending"} onClick={send}>
              {state === "sending" ? (card ? "Saving" : "Publishing") : card ? "Save changes" : "Publish card"}
            </button>
            {capture && <div className={s.split}>
              <button className="btn line" onClick={() => save(false)}><Icon name="down" size={18} />Front as PNG</button>
              <button className="btn line" onClick={() => save(true)}><Icon name="down" size={18} />Back as PNG</button>
            </div>}
          </>
        ) : (
          <>
            <h2 id="pub" className={s.title}>{card ? "Changes saved" : "Card published"}</h2>
            <p className={s.text}>{listed ? "It's on the wall now." : "It's live for anyone with the link."} You can edit it later from this browser, under My cards.</p>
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
