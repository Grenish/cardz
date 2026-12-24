"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  BLENDS, BORDERS, CROPS, FACES, FINISHES, HANDS, HOOKS, initialsOf, JOINS, LABELS, LAYOUTS, METALS, PAPERS, PATTERNS, PENS, PRINTS, randomSeed, SCENES,
  SHAPES, SLIPS, STRAPS, TONES, VINYLS, WIDTHS, luminance, type CardDesign, type Note, type Pen, type Placed,
} from "@/lib/card/design";
import { SLIP_COLOR } from "@/lib/card/paint/back";
import { imageFor, loadImage, shrink } from "@/lib/card/paint/images";
import { hasColor } from "@/lib/card/paint/pens";
import { applyPalette, BACKDROPS, HIGHLIGHTS, INKS, NEONS, PALETTES, SLIPS_IN } from "@/lib/card/palettes";
import { STICKER_NAMES, STICKER_SETS, stickerUrl, vinylOf, type StickerSet } from "@/lib/card/stickers";
import { FlatCard } from "../flat-card";
import { Icon } from "../icons";
import { newId, useStudio, type CardPart } from "../store";
import { Choice, ColorField, Group, Slider, Swatches, TextField, Toggle } from "./controls";
import s from "./panels.module.css";
import { EdgeSample, MetalSample, PatternSample, PenSample, StrapSample } from "./samples";

const fontVar = (id: string) => `var(--font-${id})`;

/** A row of buttons that swaps what is shown below it. */
function Parts<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className={s.tools} role="group" aria-label={label}>
      {options.map(([id, name]) => <button key={id} aria-pressed={value === id} className={s.toolBtn} onClick={() => onChange(id)}>{name}</button>)}
    </div>
  );
}

function PickImage({ label, max, opaque, onPick }: { label: string; max: number; opaque: boolean; onPick: (src: string) => void }) {
  const [error, setError] = useState("");
  return (
    <div>
      <label className={`btn line ${s.file}`}>
        <Icon name="image" size={18} />{label}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" className="sr" onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            const src = await shrink(file, max, opaque);
            if (src.length > 390_000) throw new Error();
            await loadImage(src);
            if (!imageFor(src)) throw new Error();
            setError("");
            onPick(src);
          } catch { setError("That picture couldn't be used. Try a smaller PNG or JPEG."); }
        }} />
      </label>
      {error && <p role="alert" className={s.error}>{error}</p>}
    </div>
  );
}

const SHOWS_PHOTO: ReadonlySet<string> = new Set(["portrait", "poster", "pass"]);

export function DetailsPanel() {
  const { design: d, field, patch } = useStudio();
  const f = d.fields;
  return (
    <>
      <Group title="You">
        <TextField label="Name" value={f.name} max={60} auto="name" placeholder="Your name" onChange={(v) => field("name", v)} />
        <div className={s.two}>
          <TextField label="Initials" value={f.initials} max={4} placeholder={initialsOf(f) || "YN"} onChange={(v) => field("initials", v)} />
          <TextField label="Role" value={f.role} max={60} auto="organization-title" onChange={(v) => field("role", v)} />
        </div>
        <TextField label="Company" value={f.company} max={60} auto="organization" onChange={(v) => field("company", v)} />
      </Group>
      <Group title="Contact">
        <TextField label="Email" type="email" value={f.email} max={80} auto="email" onChange={(v) => field("email", v)} />
        <TextField label="Phone" type="tel" value={f.phone} max={40} auto="tel" onChange={(v) => field("phone", v)} />
        <TextField label="Website" type="url" value={f.website} max={80} auto="url" onChange={(v) => field("website", v)} />
        <TextField label="Anything else" value={f.extra} max={60} placeholder="A handle, a city, booth 14" onChange={(v) => field("extra", v)} />
        <p className={s.note}>Leave anything blank and it stays off the card.</p>
      </Group>
      <Group title="Photo">
        <div className={s.row}>
          <PickImage label={d.photo ? "Change photo" : "Add a photo"} max={720} opaque
            onPick={(photo) => patch({ photo, layout: SHOWS_PHOTO.has(d.layout) ? d.layout : "portrait" })} />
          {d.photo && <button className="btn line" onClick={() => patch({ photo: null })}>Remove</button>}
        </div>
        {d.photo && (
          <>
            <Choice legend="Photo printing" columns={2} value={d.tone} options={TONES} label={(v) => LABELS.tone[v]} onChange={(tone) => patch({ tone })} />
            {d.layout !== "poster" && <Choice legend="Photo shape" columns={4} value={d.crop} options={CROPS} label={(v) => LABELS.crop[v]} onChange={(crop) => patch({ crop })} />}
          </>
        )}
        <p className={s.note}>{SHOWS_PHOTO.has(d.layout) || !d.photo ? "Shown on the Portrait, Poster and Pass layouts." : `The ${LABELS.layout[d.layout]} layout has no photo. Portrait, Poster and Pass do.`}</p>
      </Group>
    </>
  );
}

const Pic = ({ kind, id }: { kind: "finish" | "print"; id: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- tiny pre-sized renders, nothing for the optimiser to do
  <img className={s.render} src={`/swatch/${kind}-${id}.webp`} width={176} height={112} alt="" loading="lazy" />
);

const PARTS = [["layout", "Layout"], ["material", "Material"], ["colour", "Colour"], ["type", "Type"], ["pattern", "Pattern"]] as const satisfies readonly (readonly [CardPart, string])[];

export function CardPanel() {
  const { part, ui } = useStudio();
  const Part = { layout: LayoutPart, material: MaterialPart, colour: ColourPart, type: TypePart, pattern: PatternPart }[part];
  return (
    <>
      <Parts label="Parts of the card" value={part} options={PARTS} onChange={(v) => ui({ part: v })} />
      <Part />
    </>
  );
}

function LayoutPart() {
  const { design, patch, turn } = useStudio();
  // Thumbnails follow a beat behind typing and slider drags.
  const d = useDeferredValue(design);
  const thumbs = useMemo(() => LAYOUTS.map((layout) => ({ layout, design: { ...d, layout } as CardDesign })), [d]);
  return (
    <>
      <Group title="Layout">
        <Choice legend="Layout" columns={3} value={design.layout} options={LAYOUTS} label={(v) => LABELS.layout[v]}
          onChange={(layout) => patch({ layout })}
          render={(v) => <FlatCard px={132} design={thumbs.find((t) => t.layout === v)!.design} className={design.landscape ? s.thumbWide : s.thumb} />} />
        <Choice legend="Orientation" columns={2} value={design.landscape ? "wide" : "tall"} options={["tall", "wide"] as const}
          label={(v) => (v === "tall" ? "Upright" : "Sideways")} onChange={(v) => turn(v === "wide")} />
      </Group>
      <Group title="Corners">
        <Choice legend="Corners" columns={4} value={design.shape} options={SHAPES} label={(v) => LABELS.shape[v]} onChange={(shape) => patch({ shape })}
          render={(v) => <EdgeSample d={d} shape={v} />} />
        <Slider label="Size" value={design.corner} min={0} max={1} step={0.01} onChange={(corner) => patch({ corner }, "corner")} format={(v) => `${Math.round(v * 100)}%`} />
      </Group>
      <Group title="Border">
        <Choice legend="Border" columns={3} value={design.border} options={BORDERS} label={(v) => LABELS.border[v]} onChange={(border) => patch({ border })}
          render={(v) => <EdgeSample d={d} border={v} />} />
      </Group>
    </>
  );
}

function MaterialPart() {
  const { design, patch } = useStudio();
  return (
    <>
      <Group title="Material">
        <Choice legend="Material" columns={3} value={design.finish} options={FINISHES} label={(v) => LABELS.finish[v]}
          onChange={(finish) => patch({ finish })} render={(v) => <Pic kind="finish" id={v} />} />
      </Group>
      <Group title="Printing">
        <Choice legend="Printing" columns={4} value={design.print} options={PRINTS} label={(v) => LABELS.print[v]}
          onChange={(print) => patch({ print })} render={(v) => <Pic kind="print" id={v} />} />
        {design.print === "engrave" && <p className={s.note}>The laser sets the colour: scorched on wood and leather, frosted on metal and dark cards.</p>}
        {design.print === "emboss" && <p className={s.note}>Pressed up from behind with no ink, so it shows when the light catches it.</p>}
      </Group>
    </>
  );
}

/** Materials whose edges are painted. The rest show what they are made of. */
const PAINTED: ReadonlySet<string> = new Set(["cotton", "soft", "gloss", "leather", "glitter"]);

function ColourPart() {
  const { design, patch, edit } = useStudio();
  const clear = design.finish === "acrylic";
  return (
    <>
      <Group title="Colour schemes">
        <fieldset className={s.palettes}>
          <legend className="sr">Colour schemes</legend>
          {PALETTES.map((p) => (
            <button key={p.name} className={s.palette} onClick={() => edit((x) => applyPalette(x, p))} aria-label={p.name} title={p.name}
              style={{ background: `linear-gradient(${p.stock} 0 50%, ${p.accent} 50% 75%, ${p.ink} 75%)` }} />
          ))}
        </fieldset>
      </Group>
      <Group title="Your own">
        <div className={s.colors}>
          <ColorField label="Card" value={design.stock} onChange={(stock) => patch({ stock }, "stock")} />
          <ColorField label="Text" value={design.ink} onChange={(ink) => patch({ ink }, "ink")} />
          <ColorField label="Accent" value={design.accent} onChange={(accent) => patch({ accent }, "accent")} />
          {PAINTED.has(design.finish) && <ColorField label="Edge" value={design.edge} onChange={(edge) => patch({ edge }, "edge")} />}
        </div>
      </Group>
      {!clear && (
        <Group title="Card colour">
          <Choice legend="Card colour" columns={5} value={design.blend} options={BLENDS} label={(v) => LABELS.blend[v]} onChange={(blend) => patch({ blend })}
            render={(v) => <span className={s.blend} data-blend={v} style={{ "--a": design.stock, "--b": design.stock2 } as React.CSSProperties} />} />
          {design.blend !== "flat" && <ColorField label="Second card colour" value={design.stock2} onChange={(stock2) => patch({ stock2 }, "stock2")} />}
        </Group>
      )}
    </>
  );
}

function TypePart() {
  const { design, patch } = useStudio();
  return (
    <Group title="Typeface">
      <Choice legend="Typeface" columns={3} value={design.face} options={FACES} label={(v) => LABELS.face[v]} onChange={(face) => patch({ face })}
        render={(v) => <span className={s.glyphs} data-face={v} style={{ fontFamily: fontVar(v) }}>{initialsOf(design.fields) || "Aa"}</span>} />
    </Group>
  );
}

function PatternPart() {
  const { design, patch } = useStudio();
  const { stock, accent, seed } = useDeferredValue(design);
  return (
    <Group title="Pattern" action={design.pattern !== "none" && <button className={s.link} onClick={() => patch({ seed: randomSeed() })}>Shuffle</button>}>
      <Choice legend="Pattern" columns={3} value={design.pattern} options={PATTERNS} label={(v) => LABELS.pattern[v]} onChange={(pattern) => patch({ pattern })}
        render={(v) => <PatternSample kind={v} stock={stock} accent={accent} seed={seed} />} />
      <p className={s.note}>Every shuffle draws a new one. The one you leave it on is saved with the card.</p>
    </Group>
  );
}

export function LanyardPanel() {
  const { design: d, strap } = useStudio();
  const l = d.lanyard;
  return (
    <>
      <Group title="Lanyard">
        <Toggle label="Hang the card on a lanyard" checked={l.on} onChange={(on) => strap({ on })} />
      </Group>
      {l.on && (
        <>
          <Group title="Strap">
            <Choice legend="Strap pattern" columns={3} value={l.pattern} options={STRAPS} label={(v) => LABELS.strap[v]} onChange={(pattern) => strap({ pattern })}
              render={(v) => <StrapSample kind={v} l={l} />} />
            {l.pattern === "text" && (
              <TextField label="Strap text" value={l.text} max={32} placeholder={d.fields.company || d.fields.name || "Cardz"} onChange={(text) => strap({ text }, "strap-text")} />
            )}
            <div className={s.colors}>
              {l.pattern !== "rainbow" && <ColorField label="Strap" value={l.color} onChange={(color) => strap({ color }, "strap")} />}
              {l.pattern !== "solid" && l.pattern !== "rainbow" && <ColorField label={l.pattern === "text" ? "Text" : "Pattern"} value={l.color2} onChange={(color2) => strap({ color2 }, "strap2")} />}
            </div>
          </Group>
          <Group title="Width">
            <Choice legend="Strap width" columns={3} value={l.width} options={WIDTHS} label={(v) => LABELS.width[v]} onChange={(width) => strap({ width })} />
          </Group>
          <Group title="Join">
            <Choice legend="Join" columns={2} value={l.join} options={JOINS} label={(v) => LABELS.join[v]} onChange={(join) => strap({ join })} />
          </Group>
          <Group title="Clip">
            <Choice legend="Clip" columns={2} value={l.hook} options={HOOKS} label={(v) => LABELS.hook[v]} onChange={(hook) => strap({ hook })} />
            <Choice legend="Clip metal" columns={3} value={l.metal} options={METALS} label={(v) => LABELS.metal[v]} onChange={(metal) => strap({ metal })}
              render={(v) => <MetalSample kind={v} />} />
          </Group>
        </>
      )}
    </>
  );
}

export function BackdropPanel() {
  const { design: d, patch } = useStudio();
  return (
    <>
      <Group title="Backdrop">
        <p className={s.note}>What your card is photographed against. It&rsquo;s also your tile on the wall.</p>
        <Swatches legend="Backdrop" value={d.backdrop} colors={BACKDROPS} onChange={(backdrop) => patch({ backdrop }, "backdrop")} />
      </Group>
      <Group title="Setting">
        <Choice legend="Setting" columns={3} value={d.scene} options={SCENES} label={(v) => LABELS.scene[v]} onChange={(scene) => patch({ scene })}
          render={(v) => <span className={s.scene} data-scene={v} style={{ backgroundColor: d.backdrop }} />} />
      </Group>
    </>
  );
}

function Selected({ it }: { it: Placed }) {
  const { ui, setItem, raise, removeItems } = useStudio();
  const note = it.t === "note";
  return (
    <Group title={note ? "Selected text" : it.t === "qr" ? "Selected QR code" : "Selected sticker"}
      action={<button className={s.link} onClick={() => ui({ selected: null })}>Done</button>}>
      <Slider label="Size" value={Math.round(it.size)} min={note ? 24 : 90} max={note ? 600 : 1500} onChange={(size) => setItem(it.id, { size }, `size:${it.id}`)} />
      <Slider label="Turn" value={Math.round(it.rot)} min={-180} max={180} onChange={(rot) => setItem(it.id, { rot }, `rot:${it.id}`)} format={(v) => `${v} degrees`} />
      {it.t === "sticker" && (
        <>
          <Choice legend="Sticker finish" columns={3} value={vinylOf(it)} options={VINYLS} label={(v) => LABELS.vinyl[v]} onChange={(vinyl) => setItem(it.id, { vinyl })} />
          <Toggle label="White border" checked={!it.bare} onChange={(on) => setItem(it.id, { bare: !on })} />
        </>
      )}
      <div className={s.row}>
        <button className="btn line" onClick={() => raise(it.id)}><Icon name="front" size={18} />Bring to front</button>
        <button className="btn line" onClick={() => removeItems([it.id])}><Icon name="trash" size={18} />Remove</button>
      </div>
    </Group>
  );
}

/** New stickers land near the middle at a casual angle, so a few in a row don't pile up exactly. */
function scatter(mid: { x: number; y: number }) {
  const r = () => Math.random() - 0.5;
  return { x: mid.x + r() * 260, y: mid.y + r() * 380, rot: Math.round(r() * 28) };
}

const TOOLS = [["draw", "Draw"], ["erase", "Erase"], ["stickers", "Stickers"], ["text", "Text"]] as const;
const SIZE: Record<Pen, number> = { fine: 8, pencil: 9, marker: 16, brush: 16, crayon: 18, highlighter: 18, spray: 20, neon: 14, glitter: 14, gold: 11, silver: 11, rainbow: 12 };
const inksFor = (kind: Pen) => (kind === "highlighter" ? HIGHLIGHTS : kind === "neon" ? NEONS : INKS);
/** Picking up another pen keeps your colour if that pen comes in it, and starts at the pen's usual thickness. */
function takeUp(kind: Pen, pen: { kind: Pen; color: string; size: number }) {
  const mine = inksFor(kind), special = kind === "highlighter" || kind === "neon", was = pen.kind === "highlighter" || pen.kind === "neon";
  const keep = kind === pen.kind || (!special && !was) || mine.includes(pen.color);
  return { kind, size: kind === pen.kind ? pen.size : SIZE[kind], color: keep ? pen.color : mine[0] };
}

export function BackPanel() {
  const [set, setSet] = useState<StickerSet>("Faces");
  const { design: d, tool, pen, hand, selected, ui, addItem, setItem, removeItems, back } = useStudio();
  const items = d.back.items;
  const chosen = items.find((i): i is Placed => i.id === selected && i.t !== "stroke") ?? null;
  const last = [...items].reverse().find((i) => i.t === "stroke");
  const dark = luminance(d.back.color) < 0.16;
  const mid = d.landscape ? { x: 793, y: 500 } : { x: 500, y: 793 };
  const stick = async (src: string) => {
    await loadImage(src);
    const id = newId();
    addItem({ id, t: "sticker", src, size: 340, ...scatter(mid) });
    ui({ selected: id });
  };
  const site = d.fields.website || (d.fields.email && `mailto:${d.fields.email}`);
  const qrData = d.fields.website && !/^https?:/i.test(site) ? `https://${site}` : site;

  return (
    <>
      <Parts label="Back tools" value={tool} options={TOOLS} onChange={(t) => ui({ tool: t, selected: t === "stickers" || t === "text" ? selected : null })} />

      {tool === "draw" && (
        <Group title="Pen" action={last && <button className={s.link} onClick={() => removeItems([last.id])}>Remove last line</button>}>
          <Choice legend="Pen" columns={3} value={pen.kind} options={PENS} label={(v) => LABELS.pen[v]} onChange={(kind) => ui({ pen: takeUp(kind, pen) })}
            render={(v) => <PenSample kind={v} color={takeUp(v, pen).color} dark={dark} paper={d.back.color} />} />
          {hasColor(pen.kind) && (
            <Swatches legend="Pen colour" value={pen.color} colors={inksFor(pen.kind)} onChange={(color) => ui({ pen: { ...pen, color } })} />
          )}
          <Slider label="Thickness" value={pen.size} min={4} max={48} onChange={(size) => ui({ pen: { ...pen, size } })} />
          {dark && hasColor(pen.kind) && pen.color === INKS[0] && <p className={s.note}>Dark ink barely shows on this back. Try a gel pen.</p>}
        </Group>
      )}
      {tool === "erase" && <Group title="Erase"><p className={s.note}>Rub over a line to remove it. Stickers and text have their own remove button.</p></Group>}

      {tool === "stickers" && (
        <>
          {chosen && chosen.t !== "note" && <Selected it={chosen} />}
          <Group title="Stickers">
            <div className={s.chips} role="group" aria-label="Sticker sheets">
              {(Object.keys(STICKER_SETS) as StickerSet[]).map((k) => <button key={k} className={s.chipBtn} aria-pressed={k === set} onClick={() => setSet(k)}>{k}</button>)}
            </div>
            <div className={s.sheet}>
              {STICKER_SETS[set].map((id) => (
                <button key={id} className={s.sticker} onClick={() => stick(id)} aria-label={`Add ${STICKER_NAMES[id]}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
                  <img src={stickerUrl(id)} alt="" width={56} height={56} loading="lazy" />
                </button>
              ))}
            </div>
            <div className={s.row}>
              <PickImage label="Your own picture" max={420} opaque={false} onPick={stick} />
              <button className="btn line" disabled={!qrData} onClick={() => {
                const id = newId();
                addItem({ id, t: "qr", data: qrData, color: "#17191c", size: 360, ...scatter(mid), rot: 0 });
                ui({ selected: id });
              }}>QR code</button>
            </div>
            {!qrData && <p className={s.note}>Add a website or email under Details to make a QR code.</p>}
          </Group>
        </>
      )}

      {tool === "text" && (
        <>
          {chosen?.t === "note" && <Selected it={chosen} />}
          <NoteForm key={chosen?.t === "note" ? chosen.id : "new"} it={chosen?.t === "note" ? chosen : null}
            hand={hand} setHand={(h) => { ui({ hand: h }); if (chosen?.t === "note") setItem(chosen.id, h, `note:${chosen.id}`); }}
            onText={(text) => { if (chosen) setItem(chosen.id, { text }, `text:${chosen.id}`); }}
            onAdd={(text) => { const id = newId(); addItem({ id, t: "note", text, ...hand, x: mid.x, y: mid.y, size: hand.slip === "none" ? 130 : 96, rot: -3 }); ui({ selected: id }); }} />
        </>
      )}

      <Group title="Surface" action={items.length > 0 && <button className={s.link} onClick={() => { back({ items: [] }); ui({ selected: null }); }}>Clear the back</button>}>
        <Choice legend="Printed lines" columns={4} value={d.back.paper} options={PAPERS} label={(v) => LABELS.paper[v]} onChange={(paper) => back({ paper })} />
        {d.finish !== "acrylic" && <ColorField label="Back colour" value={d.back.color} onChange={(color) => back({ color }, "back-color")} />}
      </Group>
    </>
  );
}

type Lettering = Pick<Note, "hand" | "color" | "slip" | "slipColor">;

function NoteForm({ it, hand, setHand, onText, onAdd }: {
  it: Note | null;
  hand: ReturnType<typeof useStudio.getState>["hand"];
  setHand: (h: ReturnType<typeof useStudio.getState>["hand"]) => void;
  onText: (t: string) => void; onAdd: (t: string) => void;
}) {
  const [text, setText] = useState(it?.text ?? "");
  const from: Lettering = it ?? hand;
  const cur = { hand: from.hand, color: from.color, slip: from.slip ?? "none", slipColor: from.slipColor };
  const { slip } = cur;
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (it && it.text !== text && document.activeElement !== area.current) setText(it.text); }, [it, text]);
  return (
    <Group title={it ? "Edit text" : "Write something"}>
      <textarea ref={area} className={s.area} rows={3} maxLength={280} aria-label="Text for the back" placeholder="Nice to meet you" value={text}
        style={{ fontFamily: fontVar(slip === "label" ? "martian" : cur.hand) }} onChange={(e) => { setText(e.target.value); if (it) onText(e.target.value); }} />
      <Choice legend="Written on" columns={2} value={slip} options={SLIPS} label={(v) => LABELS.slip[v]} onChange={(v) => setHand({ ...cur, slip: v, slipColor: undefined })} />
      {slip !== "none" && <Swatches legend={`${LABELS.slip[slip]} colour`} value={cur.slipColor ?? SLIP_COLOR[slip]} colors={SLIPS_IN[slip]} onChange={(slipColor) => setHand({ ...cur, slipColor })} />}
      {slip !== "label" && (
        <>
          <Choice legend="Handwriting" columns={3} value={cur.hand} options={HANDS} label={(v) => LABELS.hand[v]} onChange={(h) => setHand({ ...cur, hand: h })}
            render={(v) => <span className={s.hand} style={{ fontFamily: fontVar(v) }}>{(text.trim().split(/\s+/)[0] || "Hello").slice(0, 8)}</span>} />
          <Swatches legend="Text colour" value={cur.color} colors={INKS} onChange={(color) => setHand({ ...cur, color })} />
        </>
      )}
      {!it && <button className="btn" disabled={!text.trim()} onClick={() => { onAdd(text.trim()); setText(""); }}>Add to the back</button>}
    </Group>
  );
}
