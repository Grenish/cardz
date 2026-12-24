import Link from "next/link";
import s from "./footer.module.css";

const GROUPS = [
  {
    title: "Cardz",
    links: [
      { href: "/", label: "The wall" },
      { href: "/make", label: "Open the studio" },
      { href: "/mine", label: "My cards" },
      { href: "/guides", label: "All guides" },
    ],
  },
  {
    title: "Make a card",
    links: [
      { href: "/3d-id-card-maker", label: "3D ID card maker" },
      { href: "/3d-business-card-maker", label: "Business card with vCard" },
      { href: "/event-badge-maker", label: "Event and backstage passes" },
      { href: "/character-and-cosplay-badges", label: "Character and cosplay badges" },
    ],
  },
  {
    title: "Specs and exports",
    links: [
      { href: "/id-card-dimensions", label: "ID-1 and CR80 dimensions" },
      { href: "/card-finishes-and-print-effects", label: "Materials and print finishes" },
      { href: "/export-3d-card-blender", label: "Export to Blender (GLB)" },
      { href: "/3d-print-name-badge", label: "3D print STL and 3MF" },
    ],
  },
];

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.inner}>
        <div className={s.brand}>
          <Link href="/" className={s.mark}>Cardz</Link>
          <p className={s.note}>Free, browser-based 3D ID cards and business cards. No accounts, no printing service, and not for official or government ID.</p>
        </div>
        {GROUPS.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <p className={s.heading}>{g.title}</p>
            <ul className={s.list}>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={s.link}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className={s.base}>
        <span>Cardz runs in your browser and exports GLB, glTF, OBJ, STL, and 3MF locally.</span>
        <span>Card proportion: ISO/IEC 7810 ID-1 (85.6 &times; 54 mm).</span>
      </div>
    </footer>
  );
}
