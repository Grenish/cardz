import {
  contrast, HOOKS, luminance, mix, randomSeed,
  type Blend, type Border, type CardDesign, type Face, type Finish, type Layout, type Metal, type Pattern, type Print, type Scene, type Shape, type StrapPattern,
} from "./design";
import { stockColor } from "./paint/finish";
import { applyPalette, PALETTES } from "./palettes";

/** Print methods that belong on each material, the most natural first. */
const PRINTS_ON: Record<Finish, readonly Print[]> = {
  cotton: ["press", "gold", "raised", "copper", "silver", "ink", "tint"],
  soft: ["ink", "raised", "tint", "gold", "spot", "rainbow", "black"],
  gloss: ["ink", "raised", "gold", "rainbow", "tint"],
  leather: ["gold", "engrave", "silver", "emboss", "copper"],
  wood: ["engrave", "ink", "press", "gold"],
  marble: ["gold", "black", "copper", "ink"],
  steel: ["ink", "press", "black"],
  mirror: ["ink", "engrave", "black"],
  carbon: ["silver", "gold", "rainbow", "ink"],
  holo: ["ink", "raised", "black"],
  glitter: ["ink", "raised", "black"],
  acrylic: ["ink", "engrave", "raised"],
};
/** Letterforms that suit the quiet, formal arrangements, and ones that want to shout. */
const FORMAL: readonly Face[] = ["bodoni", "limelight", "mona", "grenze", "syne"];
const LOUD: readonly Face[] = ["mona", "shoulders", "bagel", "unbounded", "slab", "syne", "yellowtail", "pixelify", "martian"];
const SHINES: ReadonlySet<Print> = new Set(["gold", "silver", "copper", "rainbow"]);
/** Prints that barely show, which only works when something else carries the name. */
const QUIET: ReadonlySet<Print> = new Set(["spot", "emboss"]);

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
/** Favours the front of the list. */
const lean = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() ** 1.6 * list.length)];
const maybe = <T,>(chance: number, yes: () => T, no: T): T => (Math.random() < chance ? yes() : no);

/**
 * A new look for the same card. Nothing typed, drawn or uploaded is touched, and every
 * combination has to pass the same test a printer would apply: can you read it?
 */
export function surprise(d: CardDesign): CardDesign {
  let best = d;
  for (let tries = 0; tries < 60; tries++) {
    const p = pick(PALETTES.filter((x) => x.stock !== d.stock));
    const finish = pick(Object.keys(PRINTS_ON) as Finish[]);
    const layout: Layout = d.photo
      ? pick(["portrait", "poster", "portrait", "poster", "pass", "badge"] as const)
      : pick(["badge", "monogram", "stack", "ticket", "spine", "calling", "poster", "portrait", "pass"] as const);
    const print = lean(PRINTS_ON[finish]);
    const formal = layout === "calling" || layout === "monogram";
    // These two print the name over the accent colour rather than the card.
    const bare = stockColor(finish, p.stock) ?? p.stock;
    const under = layout === "ticket" || layout === "poster" ? p.accent : bare;
    if (contrast(bare, p.ink) < 4.5) continue;
    // Bare metal mirrors the room, so half the time it looks far darker than it is.
    if ((finish === "steel" || finish === "mirror") && contrast(mix(bare, "#000000", 0.5), p.ink) < 3.4) continue;
    if (SHINES.has(print) && luminance(under) > 0.2) continue;
    if (print === "black" && luminance(under) < 0.25) continue;
    if (print === "tint" && contrast(under, layout === "calling" || layout === "monogram" ? p.accent : p.ink) < 3) continue;
    // Scorch marks only show on something pale.
    if (print === "engrave" && (finish === "wood" || finish === "leather") && luminance(under) < 0.24) continue;
    // On anything else it leaves a white frost, which needs some colour behind it.
    if (print === "engrave" && (finish === "acrylic" || finish === "mirror") && contrast(under, "#ffffff") < 2.6) continue;
    if (QUIET.has(print) && layout !== "monogram") continue;
    if ((layout === "calling" || layout === "monogram") && !SHINES.has(print) && print !== "engrave" && contrast(under, p.accent) < 2.2) continue;

    const calm = finish === "wood" || finish === "marble" || finish === "leather" || finish === "carbon";
    const pattern: Pattern = maybe(calm || formal ? 0.25 : 0.8,
      () => pick(["guilloche", "contour", "halftone", "rays", "tiles", "waves", "terrazzo", "stars", "circuit", "weave", "loops"] as const), "none");
    const shape: Shape = layout === "ticket" ? pick(["ticket", "ticket", "scoop"] as const) : maybe(0.25, () => pick(["cut", "scoop"] as const), "round");
    const border: Border = layout === "calling" ? "none" : maybe(formal || finish === "leather" ? 0.6 : 0.25,
      () => (finish === "leather" ? "stitch" : pick(["line", "double", "band", "stitch", "corners"] as const)), "none");
    const blend: Blend = maybe(calm || finish === "acrylic" ? 0 : 0.25, () => pick(["fade", "slant", "glow"] as const), "flat");
    const warm = parseInt(p.accent.slice(1, 3), 16) > parseInt(p.accent.slice(5, 7), 16);
    const metal: Metal = print === "gold" ? "brass" : print === "copper" ? pick(["copper", "rose"] as const) : warm ? pick(["steel", "brass", "black", "rose"] as const) : pick(["steel", "black", "white", "blue", "slick"] as const);
    const strap: StrapPattern = pick(["solid", "solid", "stripe", "band", "check", "chevron", "dots", "stars", "plaid", "fade", d.fields.company ? "text" : "stripe"] as const);
    const scene: Scene = maybe(0.4, () => pick(["glow", "fade", "grid", "dots", "stripes"] as const), "plain");
    const next = applyPalette(d, p);
    best = {
      ...next, layout, finish, print, pattern, shape, border, blend, scene, seed: randomSeed(),
      face: pick(formal ? FORMAL : LOUD),
      corner: shape === "round" ? pick([0.08, 0.2, 0.35, 0.45, 0.7]) : pick([0.25, 0.4, 0.6]),
      tone: d.photo ? pick(["colour", "colour", "mono", "duo", "dots"] as const) : d.tone,
      crop: pick(["frame", "frame", "circle", "arch", "leaf"] as const),
      // A back that has been drawn on keeps its colour, or the drawing could disappear into it.
      back: d.back.items.length ? d.back : next.back,
      lanyard: { ...next.lanyard, pattern: strap, metal, width: pick(["slim", "regular", "regular", "wide"] as const), join: pick(["stitched", "crimped"] as const), hook: pick(HOOKS) },
    };
    break;
  }
  return best;
}
