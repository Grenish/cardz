"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CardDesign } from "@/lib/card/design";
import type { ExportOptions, Format } from "@/lib/export";
import { Icon } from "./icons";
import { Choice, Toggle } from "./studio/controls";
import s from "./export-dialog.module.css";

const KINDS: { title: string; formats: { id: Format; name: string; for: string }[] }[] = [
  {
    title: "3D model",
    formats: [
      { id: "glb", name: "GLB", for: "One file for Blender, game engines and the web" },
      { id: "gltf", name: "glTF", for: "The same, with the pictures as separate files" },
      { id: "obj", name: "OBJ", for: "Opens in nearly every 3D program" },
    ],
  },
  {
    title: "3D print",
    formats: [
      { id: "stl", name: "STL", for: "Any 3D printer. Words, art and stickers are raised" },
      { id: "3mf", name: "3MF", for: "Full-colour printers. Raised and in colour" },
    ],
  },
];

const mb = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`);
/** Phones have the pixels but not always the memory. */
const roomy = () => typeof window !== "undefined" && matchMedia("(pointer: fine)").matches && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) >= 4;

export function ExportDialog({ design, onClose }: { design: CardDesign; onClose: () => void }) {
  const [o, setO] = useState<ExportOptions>(() => ({ format: "glb", lanyard: design.lanyard.on, detail: roomy() ? 4096 : 2048, bothSides: true }));
  const [stage, setStage] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const open = useRef(true);
  const group = useId();
  const print = o.format === "stl" || o.format === "3mf";
  const set = (part: Partial<ExportOptions>) => { setO({ ...o, ...part }); setDone(""); setError(""); };
  const name = KINDS.flatMap((k) => k.formats).find((f) => f.id === o.format)!.name;

  // Next keeps the page you left mounted but hidden, and an open modal would leave the next one unclickable.
  useEffect(() => {
    const el = dialog.current;
    open.current = true;
    el?.showModal();
    return () => { open.current = false; el?.close(); };
  }, []);

  const go = async () => {
    setStage("Getting ready");
    setDone("");
    setError("");
    try {
      const { exportCard } = await import("@/lib/export");
      const { blob, file } = await exportCard(design, o, (t) => open.current && setStage(t));
      // Closed half-way through: they changed their mind.
      if (!open.current) return;
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement("a"), { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDone(`${file}, ${mb(blob.size)}`);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error && /memory|print/.test(e.message) ? e.message : "The export didn't finish. Try again, or pick a smaller picture size.");
    }
    if (open.current) setStage("");
  };

  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="exp" onClose={(e) => { if (!e.currentTarget.open) onClose(); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className={s.body}>
        <button className={s.close} aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        <h2 id="exp" className={s.title}>Export in 3D</h2>
        <fieldset className={s.kinds} disabled={!!stage}>
          <legend className="sr">File format</legend>
          {KINDS.map((k) => (
            <div key={k.title} role="group" aria-label={k.title}>
              <p className={s.kind}>{k.title}</p>
              {k.formats.map((f) => (
                <label key={f.id} className={s.format}>
                  <input type="radio" className="sr" name={group} checked={o.format === f.id} onChange={() => set({ format: f.id })} />
                  <b>{f.name}</b><span>{f.for}</span>
                </label>
              ))}
            </div>
          ))}
        </fieldset>
        <fieldset className={s.options} disabled={!!stage}>
          <legend className="sr">Options</legend>
          {print ? (
            <>
              <Choice legend="Raised detail" columns={2} value={o.bothSides ? "both" : "front"} options={["both", "front"] as const}
                label={(v) => (v === "both" ? "Both sides raised" : "Flat back")} onChange={(v) => set({ bothSides: v === "both" })} />
              <p className={s.hint}>
                {o.bothSides ? "Your back art is raised too. Best on a resin printer or from a print service." : "The back is smooth, so it lies flat on a home printer's bed."}
                {design.lanyard.on ? " The slot is cut for a real lanyard, which isn't part of the print." : ""}
              </p>
            </>
          ) : (
            <>
              <Choice legend="Picture size" columns={2} value={String(o.detail) as "2048" | "4096"} options={["2048", "4096"] as const}
                label={(v) => (v === "2048" ? "2K, smaller file" : "4K, sharpest")} onChange={(v) => set({ detail: Number(v) as 2048 | 4096 })} />
              {design.lanyard.on && <Toggle label="Include the lanyard" checked={o.lanyard} onChange={(v) => set({ lanyard: v })} />}
            </>
          )}
        </fieldset>
        {error && <p role="alert" className={s.error}>{error}</p>}
        <button className="btn" disabled={!!stage} onClick={go}>{!stage && <Icon name="down" size={18} />}{stage || `Download ${name}`}</button>
        <p className={s.done} role="status">{done && <><Icon name="check" size={16} />Saved {done}</>}</p>
      </div>
    </dialog>
  );
}
