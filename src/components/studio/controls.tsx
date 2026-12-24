"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { readableOn } from "@/lib/card/design";
import s from "./controls.module.css";

export function Group({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={s.group}>
      <div className={s.groupHead}><h2 className={s.groupTitle}>{title}</h2>{action}</div>
      {children}
    </section>
  );
}

export function TextField({ label, value, onChange, max, type = "text", placeholder, hint, auto }: {
  label: string; value: string; onChange: (v: string) => void; max: number; type?: string; placeholder?: string; hint?: string; auto?: string;
}) {
  const id = useId();
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} maxLength={max} placeholder={placeholder} autoComplete={auto} spellCheck={false}
        aria-describedby={hint ? `${id}h` : undefined} onChange={(e) => onChange(e.target.value)} />
      {hint && <p id={`${id}h`} className={s.hint}>{hint}</p>}
    </div>
  );
}

/** One choice from a set, shown as pictures or words. */
export function Choice<T extends string>({ legend, value, options, onChange, columns = 3, render, label }: {
  legend: string; value: T; options: readonly T[]; onChange: (v: T) => void; columns?: number;
  render?: (v: T) => ReactNode; label: (v: T) => string;
}) {
  const name = useId();
  return (
    <fieldset className={s.choice} style={{ "--cols": columns } as CSSProperties}>
      <legend className="sr">{legend}</legend>
      {options.map((o) => (
        <label key={o} className={render ? s.pic : s.word}>
          <input type="radio" className="sr" name={name} checked={o === value} onChange={() => onChange(o)} />
          {render && <span className={s.art}>{render(o)}</span>}
          <span className={s.cap}>{label(o)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className={s.slider}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={format?.(value)}
        style={{ "--at": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={s.toggle}>
      <span>{label}</span>
      <input type="checkbox" role="switch" className="sr" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={s.track} aria-hidden="true" />
    </label>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className={s.color}>
      <span className={s.chip} style={{ background: value }}><input type="color" value={value} onChange={(e) => onChange(e.target.value)} /></span>
      <span>{label}</span>
    </label>
  );
}

/** A row of ready colours plus one you mix yourself. */
export function Swatches({ legend, value, colors, onChange }: { legend: string; value: string; colors: readonly string[]; onChange: (v: string) => void }) {
  const name = useId();
  const custom = !colors.includes(value);
  return (
    <fieldset className={s.swatches}>
      <legend className="sr">{legend}</legend>
      {colors.map((c) => (
        <label key={c} className={s.swatch} style={{ background: c, color: readableOn(c) }}>
          <input type="radio" className="sr" name={name} checked={c === value} onChange={() => onChange(c)} aria-label={c} />
        </label>
      ))}
      <label className={s.mixer} data-on={custom || undefined} style={custom ? { background: value } : undefined}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${legend}: mix your own`} />
      </label>
    </fieldset>
  );
}
