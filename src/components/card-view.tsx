"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readableOnScene, type CardRecord, type Fields } from "@/lib/card/design";
import type { StudioStage } from "@/lib/gl/studio-stage";
import { FlatCard } from "./flat-card";
import { Icon } from "./icons";
import { SoonLink } from "./soon-link";
import { forget } from "./wall-memory";
import s from "./card-view.module.css";

const ExportDialog = dynamic(() => import("./export-dialog").then((mod) => mod.ExportDialog));

function vcard(f: Fields): string {
  const esc = (v: string) => v.replace(/([\\,;])/g, "\\$1");
  const words = f.name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop()! : "";
  const site = f.website && (/^https?:/i.test(f.website) ? f.website : `https://${f.website}`);
  return [
    "BEGIN:VCARD", "VERSION:3.0",
    `N:${esc(last)};${esc(words.join(" "))};;;`, `FN:${esc(f.name || f.company)}`,
    f.company && `ORG:${esc(f.company)}`, f.role && `TITLE:${esc(f.role)}`,
    f.email && `EMAIL;TYPE=INTERNET:${esc(f.email)}`, f.phone && `TEL:${esc(f.phone)}`, site && `URL:${site}`,
    "END:VCARD",
  ].filter(Boolean).join("\r\n");
}

export function CardView({ card, mine, image, detail, older }: {
  card: CardRecord; mine: boolean; detail: string; image?: { url: string; alt: string }; older?: string;
}) {
  const d = card.design;
  const name = d.fields.name || d.fields.company || d.fields.initials;
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<StudioStage | null>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const [back, setBack] = useState(false);
  const [flat, setFlat] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let gone = false;
    import("@/lib/gl/studio-stage").then(async ({ StudioStage: Stage }) => {
      const { hasWebGL } = await import("@/lib/gl/renderer");
      if (gone || !root.current) return;
      if (!hasWebGL()) return setFlat(true);
      const st = new Stage(root.current, { drop: true });
      st.onSide = setBack;
      setBack(false);
      st.setInsets({ top: 56, right: 0, bottom: 84, left: 0 });
      st.setDesign(d);
      stage.current = st;
    });
    return () => { gone = true; stage.current?.dispose(); stage.current = null; };
  }, [d]);

  useEffect(() => { const el = confirm.current; return () => el?.close(); }, []);

  const turn = () => (stage.current ? stage.current.flip() : setBack((b) => !b));
  const save = () => {
    const url = URL.createObjectURL(new Blob([vcard(d.fields)], { type: "text/vcard" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.vcf` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { setError("Couldn't copy. Use the address bar instead."); }
  };
  const remove = async () => {
    const r = await fetch(`/api/cards/${card.id}`, { method: "DELETE" });
    // Closed first: a modal left open on a hidden page blocks clicks on the next one.
    confirm.current?.close();
    if (r.ok) { forget(); router.push("/mine"); router.refresh(); } else { setError((await r.json().catch(() => null))?.error ?? "Couldn't delete the card. Try again."); }
  };
  const contactable = d.fields.email || d.fields.phone || d.fields.website;

  return (
    <main className={s.page} style={{ backgroundColor: d.backdrop, color: readableOnScene(d, "bottom") }}>
      {image && (
        <noscript>
          <picture><img src={image.url} width={1200} height={630} alt={image.alt} className={s.poster} /></picture>
        </noscript>
      )}
      <div ref={root} className={s.stage} role="img" aria-label={`${back ? "Back" : "Front"} of the card. ${detail}.`} />
      {flat && <FlatCard design={d} back={back} px={720} className={s.flat} />}
      <header className={s.top} style={{ color: readableOnScene(d, "top") }}>
        <nav aria-label="Breadcrumb" className={s.trail}>
          <Link href="/" className={s.mark}>Cardz</Link>
          <span aria-current="page" className="sr">{name}</span>
        </nav>
        {older && <Link className={s.older} href={`/c/${older}`} prefetch={false}>Next card</Link>}
        {!mine && <SoonLink href="/make" className={`btn ${readableOnScene(d, "top") === "#ffffff" ? s.onDark : ""}`}>Make your own</SoonLink>}
        {mine && (
          <div className={s.owner}>
            <Link href={`/make/${card.id}`} className="btn quiet">Edit</Link>
            <button className="btn quiet" onClick={() => setExporting(true)}>Export 3D</button>
            <button className="btn quiet" onClick={() => confirm.current?.showModal()}>Delete</button>
          </div>
        )}
      </header>
      <section className={s.bottom}>
        <div className={s.who}>
          <h1 className={s.name}>{name}</h1>
          <noscript><p>{detail}</p></noscript>
          <p>{[d.fields.role, d.fields.company !== name && d.fields.company].filter(Boolean).join(", ")}{card.sample && " (sample card)"}</p>
        </div>
        <div className={s.actions}>
          <button className="btn quiet" onClick={turn}><Icon name="turn" size={18} />Turn over</button>
          {contactable && <button className="btn quiet" onClick={save}><Icon name="down" size={18} />Save contact</button>}
          <button className="btn quiet" onClick={copy}><Icon name={copied ? "check" : "link"} size={18} />{copied ? "Copied" : "Copy link"}</button>
        </div>
      </section>
      {error && <p role="alert" className={s.error}>{error}</p>}
      {exporting && <ExportDialog design={d} onClose={() => setExporting(false)} />}
      <dialog ref={confirm} className={s.dialog} aria-labelledby="del">
        <h2 id="del" className={s.dialogTitle}>Delete this card?</h2>
        <p>It comes off the wall and its link stops working. This can&rsquo;t be undone.</p>
        <div className={s.dialogRow}>
          <button className="btn line" onClick={() => confirm.current?.close()}>Keep it</button>
          <button className="btn danger" onClick={remove}>Delete card</button>
        </div>
      </dialog>
    </main>
  );
}
