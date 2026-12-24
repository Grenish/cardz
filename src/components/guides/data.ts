import type { Metadata } from "next";
import { LANDINGS } from "@/lib/landings";
import { social } from "@/lib/site";

export type GuideCardMeta = {
  path: string;
  label: string;
  summary: string;
  thumb: string;
  thumbAlt: string;
  group: "make" | "specs";
};

export const GUIDE_INDEX: GuideCardMeta[] = [
  {
    path: "/3d-id-card-maker",
    label: "Free 3D ID card maker with lanyard",
    summary: "Pick a material, print finish, layout, and swinging lanyard, draw on the back, then share or export.",
    thumb: "/guides/sample-cotton-front.jpg",
    thumbAlt: "Bottle green cotton paper ID card with gold foil monogram and brass crimped lanyard",
    group: "make",
  },
  {
    path: "/3d-business-card-maker",
    label: "3D business card maker with QR code and vCard",
    summary: "Two-sided calling cards with cotton paper, foil or letterpress, a back-side QR code, and .vcf download.",
    thumb: "/guides/sample-calling-front.jpg",
    thumbAlt: "Landscape cotton calling card with letterpress printing and red painted edge",
    group: "make",
  },
  {
    path: "/event-badge-maker",
    label: "Event badge and backstage pass designer",
    summary: "Prototype conference badges and passes with custom webbing widths, repeating strap text, and metal hooks.",
    thumb: "/guides/sample-pass-front.jpg",
    thumbAlt: "Vertical pass badge with guilloche pattern hanging from a slim green lanyard",
    group: "make",
  },
  {
    path: "/character-and-cosplay-badges",
    label: "Make a fictional ID card or cosplay badge",
    summary: "Build prop IDs, fictional press passes, and OC badges with lore notes, stickers, and worn finishes.",
    thumb: "/guides/sample-badge-front.jpg",
    thumbAlt: "Holographic spine badge hanging from a repeating text lanyard",
    group: "make",
  },
  {
    path: "/id-card-dimensions",
    label: "ID card dimensions: ISO 7810 ID-1, CR80, and lanyard slots",
    summary: "Exact card sizes in mm, inches, cm, and 300 DPI pixels, plus bleed, safe zones, and slot punch placement.",
    thumb: "/guides/sample-ticket-front.jpg",
    thumbAlt: "Ticket-notched cotton card showing crisp corner and notch geometry",
    group: "specs",
  },
  {
    path: "/card-finishes-and-print-effects",
    label: "Card materials and print finishes: visual swatch guide",
    summary: "All 12 card materials and 12 print finishes side by side in studio renders, with pairing rules.",
    thumb: "/swatch/finish-holo.webp",
    thumbAlt: "Holographic card finish studio swatch render",
    group: "specs",
  },
  {
    path: "/export-3d-card-blender",
    label: "Export a 3D ID card to Blender: GLB, glTF, and OBJ",
    summary: "True-to-size PBR exports at 2K or 4K, normal map conventions, glTF extensions, and optional lanyard loops.",
    thumb: "/guides/sample-carbon-front.jpg",
    thumbAlt: "Carbon fibre card with rainbow foil lettering rendered in 3D",
    group: "specs",
  },
  {
    path: "/3d-print-name-badge",
    label: "3D print an ID card or name badge: STL and 3MF guide",
    summary: "Watertight 2 mm solids with raised relief, flat-back FDM printing, layer swaps, and full-colour 3MF details.",
    thumb: "/guides/sample-steel-back.jpg",
    thumbAlt: "Brushed metal card back with a hand-drawn bicycle frame sketch",
    group: "specs",
  },
];

/** Titles, descriptions and pictures all come from the LANDINGS registry. */
export function landingMetadata(path: string): Metadata {
  const { title, description, image } = LANDINGS.find((l) => l.path === path)!;
  return { title, alternates: { canonical: path }, ...social(path, title, description, { url: image, width: 1200, height: 630, alt: title }) };
}

export const FINISH_GUIDE: { id: string; name: string; thicknessMm: string; desc: string }[] = [
  { id: "cotton", name: "Cotton paper", thicknessMm: "1.30 mm*", desc: "Fibrous uncoated stock with a painted edge. Suits letterpress, blind emboss, and flat ink." },
  { id: "soft", name: "Soft-touch", thicknessMm: "1.00 mm*", desc: "Matte velvety lamination with gentle sheen. Gives foil and spot gloss strong contrast." },
  { id: "gloss", name: "Gloss PVC", thicknessMm: "1.00 mm*", desc: "Clear-coated plastic with crisp reflections and painted edges. The classic ID card surface." },
  { id: "leather", name: "Leather", thicknessMm: "1.70 mm*", desc: "Deep pebble grain with darkened hollows and a matte painted edge. Pairs well with gold foil." },
  { id: "wood", name: "Wood", thicknessMm: "1.80 mm*", desc: "Directional timber grain running along the card length, with a darker cut edge." },
  { id: "marble", name: "Marble", thicknessMm: "2.20 mm*", desc: "Veined glossy slab with a matching polished edge. Works best with minimal type." },
  { id: "steel", name: "Brushed metal", thicknessMm: "0.85 mm*", desc: "Anisotropic brushed grain and metallic edge. Clean with laser engraving or letterpress." },
  { id: "mirror", name: "Mirror", thicknessMm: "0.85 mm*", desc: "Highly reflective metal sheet with a sharp edge. Keep copy short and bold." },
  { id: "carbon", name: "Carbon fibre", thicknessMm: "1.20 mm*", desc: "Clear-coated diagonal twill weave over a dark core edge. Popular for tech passes." },
  { id: "holo", name: "Holographic", thicknessMm: "1.00 mm*", desc: "Diffraction grating film that shifts across the spectrum as the card tilts." },
  { id: "glitter", name: "Glitter", thicknessMm: "1.10 mm*", desc: "Flake texture sealed under clearcoat with a painted edge. Built for loud event passes." },
  { id: "acrylic", name: "Acrylic", thicknessMm: "2.60 mm*", desc: "Translucent tinted sheet whose cut edges gather light. Exports with an alpha channel." },
];

export const PRINT_GUIDE: { id: string; name: string; surface: string; desc: string }[] = [
  { id: "ink", name: "Flat ink", surface: "Level", desc: "Printed directly into the surface with no height change. Most readable for small text." },
  { id: "raised", name: "Raised ink", surface: "Raised", desc: "Thermographic ink that sits proud of the stock and catches raking light." },
  { id: "spot", name: "Spot gloss", surface: "Gloss mask", desc: "Clear glossy varnish over lettering and graphics. Needs a matte card base to read clearly." },
  { id: "press", name: "Letterpress", surface: "Sunk", desc: "Ink pressed into the card stock so marks sit below the surface. Best on cotton paper." },
  { id: "emboss", name: "Blind emboss", surface: "Relief only", desc: "Height without ink: the surface catches shadows softly. Keep type large." },
  { id: "engrave", name: "Laser engraved", surface: "Sunk matte", desc: "Recessed dark etching tuned for brushed metal, mirror, and wood cards." },
  { id: "gold", name: "Gold foil", surface: "Metallic", desc: "Warm reflective foil that bridges the underlying grain for crisp highlights." },
  { id: "silver", name: "Silver foil", surface: "Metallic", desc: "Cool metallic foil that reads cleanly on navy, charcoal, claret, and dark leather." },
  { id: "copper", name: "Copper foil", surface: "Metallic", desc: "Reddish metallic foil with warmth that pairs well with forest green, cream, and brown." },
  { id: "black", name: "Black foil", surface: "Gloss dark", desc: "Sharp dark reflective foil suited to marble, light cotton, and silver stock." },
  { id: "tint", name: "Colour foil", surface: "Metallic", desc: "Uses your accent colour as a metallic foil layer instead of a fixed metal tone." },
  { id: "rainbow", name: "Rainbow foil", surface: "Diffraction", desc: "Holographic foil that fans through spectral colours as the card moves." },
];
