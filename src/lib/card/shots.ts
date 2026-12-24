import { rng, seedOf, SHOTS, type CardDesign, type Placed, type Shot } from "./design";

/** What to call whoever the card belongs to. */
export const titleOf = (d: CardDesign) => (d.fields.name || d.fields.company || d.fields.initials || "Cardz").trim();
/** Things on the back that could come off it. */
export const loose = (d: CardDesign) => d.back.items.filter((i): i is Placed => i.t === "sticker" || (i.t === "note" && !!i.slip && i.slip !== "none"));

/** Shots with the name set large beside the card, which a very long word would shrink to nothing. */
const LETTERED: readonly Shot[] = ["headline", "neon"];

/**
 * The ways this card could be photographed for its link, best first. What someone put on it
 * leads: a photo, stickers, a drawing. The rest come in an order of the card's own, so two
 * plain cards still get different pictures, and one card always gets the same.
 */
export function shotsFor(d: CardDesign): Shot[] {
  const title = titleOf(d), r = rng(seedOf(`${title}|${d.seed}|${d.layout}|${d.finish}`)), stickers = loose(d).length;
  const own: Shot[] = [], rest: Shot[] = ["headline", "chorus", "fan", "swarm", "flash", "macro", "neon"];
  if (d.photo) own.push("billboard");
  if (stickers) own.push("burst");
  if (d.back.items.some((i) => i.t !== "qr")) own.push("mural");
  if (d.lanyard.on) rest.push("ribbon", "tower");
  const shuffle = (list: Shot[]) => list.map((s) => [r(), s] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const a = shuffle(own), b = shuffle(title.split(/[\s-]+/).some((w) => w.length > 13) ? rest.filter((s) => !LETTERED.includes(s)) : rest);
  const all = a.length && r() < 0.28 ? [b[0], ...a, ...b.slice(1)] : [...a, ...b];
  // One picked by hand stays, for as long as the card still has what it shows.
  return d.shot && all.includes(d.shot) ? [d.shot, ...all.filter((s) => s !== d.shot)] : all;
}
export { SHOTS };
