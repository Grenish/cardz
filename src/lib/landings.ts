export type Landing = { path: string; title: string; description: string; updated: string; image: string };

const UPDATED = "2026-12-25";

/** Editorial guides and tool landing pages, read by the sitemap and the guides index. */
export const LANDINGS: Landing[] = [
  {
    path: "/guides",
    title: "Guides to 3D ID cards, badges, prints, and exports",
    description: "Practical guides on designing realistic 3D ID cards, business cards, event badges, character props, ISO ID-1 sizes, finishes, 3D printing, and Blender exports.",
    updated: UPDATED,
    image: "/og/guides.jpg",
  },
  {
    path: "/3d-id-card-maker",
    title: "Free 3D ID card maker with lanyard",
    description: "Design a realistic 3D ID card in your browser with real materials, foil printing, a swinging lanyard, and drawings on the back. Free, no account, share or export.",
    updated: UPDATED,
    image: "/og/3d-id-card-maker.jpg",
  },
  {
    path: "/3d-business-card-maker",
    title: "3D business card maker with QR code and vCard",
    description: "Make a two-sided 3D business card with cotton stock, letterpress, foil, and a QR code on the back. Share one link with a vCard contact download, no sign-up.",
    updated: UPDATED,
    image: "/og/3d-business-card-maker.jpg",
  },
  {
    path: "/event-badge-maker",
    title: "Event badge and backstage pass designer",
    description: "Prototype a conference badge, press pass, or backstage pass in 3D with custom strap webbing, repeating lanyard text, metal hooks, and back-side notes.",
    updated: UPDATED,
    image: "/og/event-badge-maker.jpg",
  },
  {
    path: "/3d-print-name-badge",
    title: "3D print an ID card or name badge: STL and 3MF guide",
    description: "Export your card as a watertight STL or full-colour 3MF with raised lettering, an optional flat back, and a real lanyard slot, plus slicer tips.",
    updated: UPDATED,
    image: "/og/3d-print-name-badge.jpg",
  },
  {
    path: "/export-3d-card-blender",
    title: "Export a 3D ID card to Blender: GLB, glTF, and OBJ",
    description: "Download a true-to-size 3D card and lanyard with baked 2K or 4K PBR textures. Compare GLB, glTF, and OBJ formats, scale, normal maps, and material extensions.",
    updated: UPDATED,
    image: "/og/export-3d-card-blender.jpg",
  },
  {
    path: "/id-card-dimensions",
    title: "ID card dimensions: ISO 7810 ID-1, CR80, and lanyard slots",
    description: "Exact CR80 and ISO/IEC 7810 ID-1 card sizes in millimetres, inches, centimetres, and 300 DPI pixels, with bleed, safe zones, corner radius, and slot punch specs.",
    updated: UPDATED,
    image: "/og/id-card-dimensions.jpg",
  },
  {
    path: "/card-finishes-and-print-effects",
    title: "Card materials and print finishes: visual swatch guide",
    description: "Compare all 12 card materials and 12 print finishes in real studio renders, from cotton paper and letterpress to holographic film, leather, acrylic, and rainbow foil.",
    updated: UPDATED,
    image: "/og/card-finishes-and-print-effects.jpg",
  },
  {
    path: "/character-and-cosplay-badges",
    title: "Make a fictional ID card or cosplay badge",
    description: "Build character IDs, fictional press passes, and tabletop RPG prop badges with two-sided lore notes, stickers, custom strap text, and 3D sharing or export.",
    updated: UPDATED,
    image: "/og/character-and-cosplay-badges.jpg",
  },
];
