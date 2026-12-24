import {
  Alfa_Slab_One, Bagel_Fat_One, Big_Shoulders, Bodoni_Moda, Caveat, Gochi_Hand, Grenze_Gotisch, Homemade_Apple, Limelight, Martian_Mono, Mona_Sans,
  Permanent_Marker, Pixelify_Sans, Reenie_Beanie, Rock_Salt, Sedgwick_Ave_Display, Syne, Unbounded, Yellowtail,
} from "next/font/google";
import type { Face, Hand } from "./design";

// Mona is the interface face, so it alone is preloaded. The rest are fetched
// the first time a card on screen is set in them.
export const mona = Mona_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mona" });
const bodoni = Bodoni_Moda({ subsets: ["latin"], preload: false, variable: "--font-bodoni" });
const shoulders = Big_Shoulders({ subsets: ["latin"], preload: false, adjustFontFallback: false, variable: "--font-shoulders" });
const martian = Martian_Mono({ subsets: ["latin"], axes: ["wdth"], preload: false, variable: "--font-martian" });
const bagel = Bagel_Fat_One({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-bagel" });
const unbounded = Unbounded({ subsets: ["latin"], preload: false, variable: "--font-unbounded" });
const syne = Syne({ subsets: ["latin"], preload: false, variable: "--font-syne" });
const slab = Alfa_Slab_One({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-slab" });
const limelight = Limelight({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-limelight" });
const yellowtail = Yellowtail({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-yellowtail" });
const grenze = Grenze_Gotisch({ subsets: ["latin"], preload: false, variable: "--font-grenze" });
const pixelify = Pixelify_Sans({ subsets: ["latin"], preload: false, variable: "--font-pixelify" });
const apple = Homemade_Apple({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-apple" });
const rock = Rock_Salt({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-rock" });
const sedgwick = Sedgwick_Ave_Display({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-sedgwick" });
const caveat = Caveat({ subsets: ["latin"], preload: false, variable: "--font-caveat" });
const gochi = Gochi_Hand({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-gochi" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-marker" });
const reenie = Reenie_Beanie({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-reenie" });

export const fontVariables = [
  mona, bodoni, shoulders, martian, bagel, unbounded, syne, slab, limelight, yellowtail, grenze, pixelify,
  caveat, gochi, marker, reenie, apple, rock, sedgwick,
]
  .map((f) => f.variable)
  .join(" ");

export type Type = {
  family: string;
  weight: number;
  /** CSS font-stretch keyword; the canvas `font` shorthand accepts these everywhere. */
  stretch: "condensed" | "semi-condensed" | "normal" | "expanded";
  /** Letter-spacing in em. */
  track: number;
  lead: number;
  caps?: boolean;
};

/**
 * next/font appends a metrics fallback backed by a local Arial or Times. Where
 * that font isn't installed (Linux, Android), `document.fonts.load` rejects for
 * the whole list before the real face arrives, so canvas text names only the real face.
 */
const real = (stack: string) => `${stack.split(",")[0]}, sans-serif`;
const t = (stack: string, weight: number, stretch: Type["stretch"], track: number, lead: number, caps?: boolean): Type =>
  ({ family: real(stack), weight, stretch, track, lead, caps });

export const DISPLAY: Record<Face, Type> = {
  mona: t(mona.style.fontFamily, 800, "expanded", -0.025, 0.94),
  bodoni: t(bodoni.style.fontFamily, 500, "normal", -0.02, 0.98),
  shoulders: t(shoulders.style.fontFamily, 800, "normal", 0, 0.88, true),
  martian: t(martian.style.fontFamily, 600, "semi-condensed", -0.05, 1.04),
  bagel: t(bagel.style.fontFamily, 400, "normal", -0.01, 0.94),
  unbounded: t(unbounded.style.fontFamily, 600, "normal", -0.035, 1.02),
  syne: t(syne.style.fontFamily, 800, "normal", -0.02, 1),
  slab: t(slab.style.fontFamily, 400, "normal", -0.005, 1.02),
  limelight: t(limelight.style.fontFamily, 400, "normal", 0, 1.02),
  yellowtail: t(yellowtail.style.fontFamily, 400, "normal", 0, 1.06),
  grenze: t(grenze.style.fontFamily, 700, "normal", -0.005, 0.9),
  pixelify: t(pixelify.style.fontFamily, 600, "normal", 0, 0.98),
};

const monaText = t(mona.style.fontFamily, 500, "normal", 0, 1.32);
const martianText = t(martian.style.fontFamily, 400, "semi-condensed", -0.02, 1.4);
export const TEXT: Record<Face, Type> = {
  mona: monaText, bodoni: monaText, shoulders: monaText, bagel: monaText, unbounded: monaText, martian: martianText,
  syne: monaText, slab: monaText, limelight: monaText, yellowtail: monaText, grenze: monaText, pixelify: martianText,
};
export const MONO = martianText;

export const HAND: Record<Hand, Type> = {
  caveat: t(caveat.style.fontFamily, 600, "normal", 0, 0.94),
  gochi: t(gochi.style.fontFamily, 400, "normal", 0, 0.98),
  marker: t(marker.style.fontFamily, 400, "normal", 0, 1.08),
  reenie: t(reenie.style.fontFamily, 400, "normal", 0, 0.82),
  apple: t(apple.style.fontFamily, 400, "normal", 0, 1.62),
  rock: t(rock.style.fontFamily, 400, "normal", 0, 1.56),
  sedgwick: t(sedgwick.style.fontFamily, 400, "normal", 0, 0.98),
  mona: t(mona.style.fontFamily, 700, "normal", -0.01, 1.08),
  martian: t(martian.style.fontFamily, 500, "semi-condensed", -0.03, 1.3),
};

/** Raised capitals from a label maker, whatever hand the note was in. */
export const LABEL: Type = t(martian.style.fontFamily, 600, "normal", 0.07, 1.5, true);

export const fontString = (f: Type, size: number) => `${f.weight} ${f.stretch} ${size}px ${f.family}`;
