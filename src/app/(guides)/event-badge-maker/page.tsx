import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/event-badge-maker";
export const metadata = landingMetadata(PATH);

export default function EventBadgeMakerPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "Event badge and backstage pass designer",
          url: `${SITE_URL}${PATH}`,
          description: "Prototype a conference badge, press pass, or backstage pass in 3D with custom lanyard webbing, repeating strap text, metal hardware, and back-side notes.",
        })}
      />
      <Breadcrumbs current="Event badges & passes" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>Event badge and backstage pass designer</h1>
          <p className={s.lede}>
            Prototype a conference badge, crew pass, press credential, or backstage laminate in 3D before ordering hardware. Pair portrait or ticket-notched card geometry with real lanyard widths (10, 15, or 20 mm), repeating strap text, four clip types, and nine metal finishes.
          </p>
          <div className={s.actions}>
            <Link href="/make?start=event-pass" className="btn">Prototype a pass</Link>
            <Link href="/export-3d-card-blender" className={s.textLink}>Export for promos &amp; slides</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-pass-front.jpg"
            alt="Vertical pass badge with guilloche pattern on a slim green lanyard"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Pass layout with guilloch&eacute; background, Martian Mono type, and a 10 mm slim strap (<Link href="/c/sample06">inspect in 3D</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Strap widths</dt><dd>10 / 15 / 20 mm</dd></div>
          <div className={s.fact}><dt>Strap patterns</dt><dd>12 (incl. custom text)</dd></div>
          <div className={s.fact}><dt>Hardware</dt><dd>4 hooks, 9 metals</dd></div>
          <div className={s.fact}><dt>Bulk CSV import</dt><dd>Not included</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="anatomy">
          <div className={s.bandHead}>
            <h2 id="anatomy" className={s.h2}>Every lanyard option you can test</h2>
            <p className={s.bandNote}>Event visuals often fall apart on the strap and clip. Preview them together with the card.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Options in Cardz</th>
                  <th>Practical note</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Strap width</strong></td>
                  <td>Slim (<span className="mono">10 mm</span>), Regular (<span className="mono">15 mm</span>), Wide (<span className="mono">20 mm</span>)</td>
                  <td>Use 20 mm when repeating event names or sponsors need to stay legible from a few metres away.</td>
                </tr>
                <tr>
                  <td><strong>Webbing pattern</strong></td>
                  <td>Solid, Pinstripe, Bands, Checks, Chevrons, Dots, Stars, Plaid, Camo, Fade, Rainbow, Text</td>
                  <td>Text pattern wraps up the left strand and down the right so words read upright without mirroring.</td>
                </tr>
                <tr>
                  <td><strong>Join</strong></td>
                  <td>Stitched fold or Metal crimp</td>
                  <td>Stitched folds show matching webbing and thread tension; crimps add a folded sheet-metal clamp matching your hook.</td>
                </tr>
                <tr>
                  <td><strong>Hook</strong></td>
                  <td>Lobster claw, Carabiner, Bolt snap, Split ring</td>
                  <td>All four are cast geometry threaded directly through the <code>15 &times; 3.2 mm</code> top slot.</td>
                </tr>
                <tr>
                  <td><strong>Metal finish</strong></td>
                  <td>Steel, Black, White, Brass, Copper, Rose gold, Red, Blue, Oil slick</td>
                  <td>Pair black or oil slick hardware with holographic or carbon fibre crew passes for high contrast.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="styles">
          <div className={s.bandHead}>
            <h2 id="styles" className={s.h2}>Pass layouts that read at a glance</h2>
            <p className={s.bandNote}>At a venue door or conference check-in, role and colour coding matter more than fine ornament.</p>
          </div>
          <div className={s.wideContent}>
            <div className={s.pair}>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-badge-front.jpg"
                  alt="Holographic spine pass hanging from a black carabiner and custom repeating text strap"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption><strong>Crew / VIP:</strong> Holographic stock, Spine layout, repeating strap text, metal crimp, carabiner (<Link href="/c/sample03">sample</Link>).</figcaption>
              </figure>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-ticket-front.jpg"
                  alt="Ticket-notched cotton pass card with radiating pattern and postcard back"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption><strong>Stub / screening:</strong> Ticket-notched corners (notch at 70% down), rays pattern, postcard back (<Link href="/c/sample08">sample</Link>).</figcaption>
              </figure>
            </div>
            <div className={s.prose}>
              <p>
                <strong>Separate access tiers by material and edge colour.</strong> Gloss PVC with a bright painted edge reads cleanly for general attendees; holographic or carbon fibre with rainbow foil stands out instantly for speakers, artists, and production crew.
              </p>
              <p>
                <strong>Put useful info on the back.</strong> Use the ruled, checklist, grid, or postcard backing papers to sketch a room map, paste a schedule note, or add a QR code pointing to the event timetable or Wi-Fi guide.
              </p>
              <div className={s.callout}>
                <p className={s.calloutTitle}>Use Cardz for the hero design, not the attendee spreadsheet</p>
                <p>
                  Cardz designs one badge at a time. It does not import CSV attendee lists or export bulk print PDFs. Once you dial in the look and share a live 3D preview with organisers at <code>/c/[id]</code> (or drop the GLB into keynote slides), build the final mail-merged print run in your event platform or layout tool.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className={s.band} aria-labelledby="faq">
          <div className={s.bandHead}>
            <h2 id="faq" className={s.h2}>Common questions</h2>
          </div>
          <QaList
            items={[
              {
                q: "Does the exported GLB include the lanyard loop?",
                a: <>Yes. When the lanyard is enabled, the 3D export dialog includes an <strong>Include the lanyard</strong> toggle. Cardz closes the two strands smoothly over the neck into a full loop and exports the strap webbing, join, D-ring, and hook together.</>,
              },
              {
                q: "What card size does Cardz use compared to 3x4 inch or A6 conference pouches?",
                a: <>Cardz uses ISO 7810 ID-1 (<code>85.6 &times; 54 mm</code>, or roughly <code>2.125 &times; 3.375 in</code>), which is standard credit-card / CR80 PVC badge size. That fits flush-punched lanyards directly without needing a plastic pouch, though oversized 3&times;4 in or A6 holders will be noticeably larger.</>,
              },
              {
                q: "Can I use Cardz to copy an existing venue or festival pass?",
                a: <>No. Only design passes for your own events, mockups, or fictional projects. Do not imitate real event security credentials or press passes you are not authorised to issue.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/id-card-dimensions", "/card-finishes-and-print-effects", "/export-3d-card-blender"]} />
      </div>

      <StudioCta
        start="event-pass"
        title="Test your badge and strap together"
        text="Pick Pass, Spine, or Ticket layout, dial in your strap pattern and hardware, and share the link with your team for approval."
      />
    </div>
  );
}
