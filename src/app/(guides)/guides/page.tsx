import Link from "next/link";
import { GUIDE_INDEX, landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, StudioCta } from "@/components/guides/parts";
import s from "@/components/guides/guide.module.css";

export const metadata = landingMetadata("/guides");

export default function GuidesPage() {
  const make = GUIDE_INDEX.filter((g) => g.group === "make");
  const specs = GUIDE_INDEX.filter((g) => g.group === "specs");
  return (
    <div className={s.page}>
      <Breadcrumbs current="Guides" path="/guides" />
      <header className={s.indexHead}>
        <h1 className={s.h1}>Guides</h1>
        <p className={s.lede}>
          Practical notes on designing 3D ID cards, business cards, event passes, and character props in Cardz, plus exact dimensions, material pairings, Blender exports, and 3D printing tips.
        </p>
      </header>

      <div className={s.body} style={{ paddingTop: 12 }}>
        <section className={s.wideContent} aria-labelledby="make-heading">
          <h2 id="make-heading" className={s.h2}>Make a card</h2>
          <div className={s.indexGrid}>
            {make.map((g) => (
              <Link key={g.path} href={g.path} className={s.indexCard}>
                <img src={g.thumb} alt={g.thumbAlt} width={168} height={168} className={s.indexThumb} />
                <div className={s.indexBody}>
                  <h3 className={s.indexTitle}>{g.label}</h3>
                  <p className={s.indexDesc}>{g.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className={s.wideContent} aria-labelledby="specs-heading">
          <h2 id="specs-heading" className={s.h2}>Specs, finishes, and exports</h2>
          <div className={s.indexGrid}>
            {specs.map((g) => (
              <Link key={g.path} href={g.path} className={s.indexCard}>
                <img src={g.thumb} alt={g.thumbAlt} width={168} height={168} className={s.indexThumb} />
                <div className={s.indexBody}>
                  <h3 className={s.indexTitle}>{g.label}</h3>
                  <p className={s.indexDesc}>{g.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <StudioCta
        title="Ready to build one?"
        text="Open the studio straight away. No sign-up, no watermarks, and every card can be shared as a link or exported in 3D."
      />
    </div>
  );
}
