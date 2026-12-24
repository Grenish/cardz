import type { CardDesign } from "../design";
import { DISPLAY, HAND, LABEL, MONO, TEXT, fontString } from "../fonts";
import { loadImage } from "./images";

const fontsReady = new Set<string>();

function fontsFor(d: CardDesign): Set<string> {
  const fonts = new Set([fontString(DISPLAY[d.face], 40), fontString(TEXT[d.face], 40), fontString({ ...TEXT[d.face], weight: 700 }, 40)]);
  if (d.layout === "pass") fonts.add(fontString(MONO, 40));
  if (d.lanyard.on && d.lanyard.pattern === "text") fonts.add(fontString(DISPLAY.mona, 40));
  for (const it of d.back.items) if (it.t === "note") fonts.add(fontString(it.slip === "label" ? LABEL : HAND[it.hand], 40));
  return fonts;
}
const picturesFor = (d: CardDesign) => [...(d.photo ? [d.photo] : []), ...d.back.items.flatMap((it) => (it.t === "sticker" ? [it.src] : []))];

/** Load exactly the fonts and pictures this card uses, and nothing else. */
export async function prepare(d: CardDesign): Promise<void> {
  const jobs: Promise<unknown>[] = picturesFor(d).map(loadImage);
  for (const f of fontsFor(d)) {
    if (!fontsReady.has(f)) jobs.push(document.fonts.load(f, "Aé").then(() => fontsReady.add(f), () => {}));
  }
  await Promise.all(jobs);
}

/** True when `prepare` would resolve without waiting, so a repaint can happen this frame. */
export function isPrepared(d: CardDesign, imageReady: (src: string) => unknown): boolean {
  for (const f of fontsFor(d)) if (!fontsReady.has(f)) return false;
  return picturesFor(d).every((src) => !!imageReady(src));
}

export { BackPainter } from "./back";
export { FrontPainter } from "./front";
