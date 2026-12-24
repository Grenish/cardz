import Link from "next/link";
import { FINISH_GUIDE, landingMetadata, PRINT_GUIDE } from "@/components/guides/data";
import { Breadcrumbs, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/card-finishes-and-print-effects";
export const metadata = landingMetadata(PATH);

export default function FinishesPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "Card materials and print finishes: visual swatch guide",
          url: `${SITE_URL}${PATH}`,
          description: "Compare all 12 Cardz materials and 12 print finishes in real studio renders, with pairing rules and thickness details.",
        })}
      />
      <Breadcrumbs current="Materials & print finishes" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>Card materials and print finishes: visual swatch guide</h1>
          <p className={s.lede}>
            Every swatch below is rendered directly from Cardz&rsquo;s 3D studio shader. Compare all 12 card stocks and 12 print treatments side by side, and see which combinations reinforce each other rather than fight for attention.
          </p>
          <div className={s.actions}>
            <Link href="/make" className="btn">Try finishes live</Link>
            <Link href="/export-3d-card-blender" className={s.textLink}>How finishes bake to PBR</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-carbon-front.jpg"
            alt="Carbon fibre ID card with rainbow foil lettering and dark edge"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Carbon fibre twill weave paired with rainbow diffraction foil (<Link href="/c/sample15">inspect in 3D</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Card materials</dt><dd>12 physical stocks</dd></div>
          <div className={s.fact}><dt>Print effects</dt><dd>12 ink, relief &amp; foil</dd></div>
          <div className={s.fact}><dt>Painted edges</dt><dd>Cotton, soft, PVC, leather, glitter</dd></div>
          <div className={s.fact}><dt>Patterns</dt><dd>11 seeded textures</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="materials">
          <div className={s.bandHead}>
            <h2 id="materials" className={s.h2}>12 card materials</h2>
            <p className={s.bandNote}>
              *On-screen thickness is slightly heavier than standard 0.76 mm PVC so the edge catches light clearly.
            </p>
          </div>
          <div className={s.swatches}>
            {FINISH_GUIDE.map((f) => (
              <article key={f.id} className={s.swatch}>
                <img
                  src={`/swatch/finish-${f.id}.webp`}
                  alt={`${f.name} card material studio swatch`}
                  width={352}
                  height={224}
                  loading="lazy"
                />
                <div className={s.swatchBody}>
                  <div className={s.swatchTop}>
                    <h3 className={s.swatchName}>{f.name}</h3>
                    <span className={s.swatchSpec}>{f.thicknessMm}</span>
                  </div>
                  <p className={s.swatchDesc}>{f.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={s.band} aria-labelledby="prints">
          <div className={s.bandHead}>
            <h2 id="prints" className={s.h2}>12 print effects</h2>
            <p className={s.bandNote}>
              Height, roughness, and metalness are drawn onto a separate printing plate so light reacts differently on ink, varnish, and bare stock.
            </p>
          </div>
          <div className={s.swatches}>
            {PRINT_GUIDE.map((p) => (
              <article key={p.id} className={s.swatch}>
                <img
                  src={`/swatch/print-${p.id}.webp`}
                  alt={`${p.name} print effect studio swatch`}
                  width={352}
                  height={224}
                  loading="lazy"
                />
                <div className={s.swatchBody}>
                  <div className={s.swatchTop}>
                    <h3 className={s.swatchName}>{p.name}</h3>
                    <span className={s.swatchSpec}>{p.surface}</span>
                  </div>
                  <p className={s.swatchDesc}>{p.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={s.band} aria-labelledby="pairings">
          <div className={s.bandHead}>
            <h2 id="pairings" className={s.h2}>What pairs well (and what clashes)</h2>
            <p className={s.bandNote}>The same rules that hold in a real print shop hold under Cardz&rsquo;s lighting.</p>
          </div>
          <div className={s.matrix}>
            <div className={s.matrixCol}>
              <h3 className={s.matrixTitle}>Combinations that work</h3>
              <ul className={s.matrixList}>
                <li><strong>Cotton paper + letterpress or blind emboss.</strong> Uncoated fibrous stock absorbs ink softly and shows recessed shadows cleanly.</li>
                <li><strong>Soft-touch + spot gloss or metallic foil.</strong> A velvety matte surface makes clear varnish and gold, silver, or copper foil jump out when tilted.</li>
                <li><strong>Brushed metal or wood + laser engraving.</strong> Dark recessed marks follow the grain direction without fighting the surface reflection.</li>
                <li><strong>Leather + gold foil + stitched border.</strong> Deep pebble grain bridges smoothly under hot-stamped foil.</li>
                <li><strong>Carbon fibre + rainbow foil.</strong> Tight diagonal twill gives spectral foil highlights a calm dark ground.</li>
              </ul>
            </div>
            <div className={s.matrixCol}>
              <h3 className={s.matrixTitle}>Combinations to avoid</h3>
              <ul className={s.matrixList}>
                <li><strong>Spot gloss on raw cotton or mirror.</strong> Spot gloss needs a matte-to-shine contrast; on mirror or gloss PVC it disappears, and on real cotton liquid varnish sinks in.</li>
                <li><strong>Blind emboss with tiny body text.</strong> Without ink contrast, thin phone numbers and email addresses vanish unless the card is rotated directly toward a light.</li>
                <li><strong>Busy patterns under glitter or marble.</strong> Heavy guilloch&eacute; or terrazzo patterns compete with strong natural veins and flakes. Pick <em>None</em> when the material already has texture.</li>
                <li><strong>Low-contrast foil on pale stock.</strong> Silver foil on light grey or gold foil on cream looks refined up close but becomes unreadable from arm&rsquo;s length.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className={s.band} aria-labelledby="edges">
          <div className={s.bandHead}>
            <h2 id="edges" className={s.h2}>How card edges behave</h2>
          </div>
          <div className={s.prose}>
            <p>
              Five finishes take a custom painted edge colour: <strong>Cotton paper</strong>, <strong>Soft-touch</strong>, <strong>Gloss PVC</strong>, <strong>Leather</strong>, and <strong>Glitter</strong>. Changing the edge colour swatch updates the cut rim directly without affecting the faces.
            </p>
            <p>
              The remaining seven finishes show the material itself at the edge: brushed metal and mirror show a metallic rim, wood shows darker end-grain, marble mirrors the polished face colour, carbon fibre shows a black core, holographic gets a clear-coated light edge, and acrylic glows softly where light gathers along the cut perimeter.
            </p>
          </div>
        </section>

        <RelatedGuides paths={["/3d-id-card-maker", "/3d-business-card-maker", "/export-3d-card-blender"]} />
      </div>

      <StudioCta
        title="See them move under studio light"
        text="Open the studio to drag a card across every material and print finish live."
      />
    </div>
  );
}
