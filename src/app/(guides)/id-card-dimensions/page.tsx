import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { DimensionsDiagram } from "@/components/guides/diagrams";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/id-card-dimensions";
export const metadata = landingMetadata(PATH);

export default function IdCardDimensionsPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "ID card dimensions: ISO 7810 ID-1, CR80, and lanyard slots",
          url: `${SITE_URL}${PATH}`,
          description: "Exact CR80 and ISO/IEC 7810 ID-1 card sizes in millimetres, inches, centimetres, and 300 DPI pixels, plus bleed, safe zones, corner radius, and slot punch specs.",
        })}
      />
      <Breadcrumbs current="ID card dimensions" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>ID card dimensions: ISO 7810 ID-1, CR80, and lanyard slots</h1>
          <p className={s.lede}>
            A standard ID card (ISO/IEC 7810 ID-1, commonly called CR80) measures <strong>85.60 &times; 53.98 mm</strong> (rounded to <strong>85.6 &times; 54 mm</strong>, or <strong>3.375 &times; 2.125 in</strong>), with a standard PVC thickness of <strong>0.76 mm (30 mil)</strong> and a corner radius around <strong>3.18 mm (1/8 in)</strong>.
          </p>
          <div className={s.actions}>
            <Link href="/make" className="btn">Design at ID-1 size</Link>
            <Link href="/3d-print-name-badge" className={s.textLink}>3D printing dimensions</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-ticket-front.jpg"
            alt="Ticket-notched cotton card showing crisp corner and notch geometry at ISO ID-1 proportions"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Ticket-notched proportions inside the same ID-1 frame. Cardz uses a <code>1000 &times; 1586</code> unit grid for both faces (<Link href="/c/sample08">sample</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>ISO 7810 ID-1 / CR80</dt><dd>85.60 &times; 53.98 mm</dd></div>
          <div className={s.fact}><dt>300 DPI trim pixels</dt><dd>1011 &times; 638 px</dd></div>
          <div className={s.fact}><dt>PVC thickness</dt><dd>0.76 mm (30 mil)</dd></div>
          <div className={s.fact}><dt>Cardz slot punch</dt><dd>15 &times; 3.2 mm</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="diagram">
          <div className={s.bandHead}>
            <h2 id="diagram" className={s.h2}>Reference layout</h2>
            <p className={s.bandNote}>Use 2 mm bleed outside the trim line and keep names, codes, and faces 3 mm inside.</p>
          </div>
          <DimensionsDiagram />
        </section>

        <section className={s.band} aria-labelledby="sizes">
          <div className={s.bandHead}>
            <h2 id="sizes" className={s.h2}>CR80 / ID-1 measurements in every unit</h2>
            <p className={s.bandNote}>Orientation flips width and height. Values assume 300 DPI print artwork.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Measurement</th>
                  <th>Millimetres</th>
                  <th>Centimetres</th>
                  <th>Inches</th>
                  <th>300 DPI (landscape)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Trim size (finished card)</strong></td>
                  <td className="mono">85.60 &times; 53.98</td>
                  <td className="mono">8.56 &times; 5.40</td>
                  <td className="mono">3.375 &times; 2.125</td>
                  <td className="mono">1011 &times; 638 px</td>
                </tr>
                <tr>
                  <td><strong>Canvas with 2 mm bleed</strong></td>
                  <td className="mono">89.60 &times; 57.98</td>
                  <td className="mono">8.96 &times; 5.80</td>
                  <td className="mono">3.528 &times; 2.283</td>
                  <td className="mono">1058 &times; 685 px</td>
                </tr>
                <tr>
                  <td><strong>Safe zone (3 mm inset)</strong></td>
                  <td className="mono">79.60 &times; 47.98</td>
                  <td className="mono">7.96 &times; 4.80</td>
                  <td className="mono">3.134 &times; 1.889</td>
                  <td className="mono">940 &times; 567 px</td>
                </tr>
                <tr>
                  <td><strong>Corner radius (standard PVC)</strong></td>
                  <td className="mono">3.18</td>
                  <td className="mono">0.32</td>
                  <td className="mono">0.125 (1/8&quot;)</td>
                  <td className="mono">~38 px</td>
                </tr>
                <tr>
                  <td><strong>Nominal thickness (ISO range)</strong></td>
                  <td className="mono">0.76 (0.68&ndash;0.84)</td>
                  <td className="mono">0.076</td>
                  <td className="mono">0.030 (30 mil)</td>
                  <td className="mono">N/A</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="compare-cards">
          <div className={s.bandHead}>
            <h2 id="compare-cards" className={s.h2}>How ID-1 compares to business cards and badges</h2>
            <p className={s.bandNote}>A subtle aspect-ratio difference matters when moving artwork between templates.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Card type</th>
                  <th>Size (mm)</th>
                  <th>Size (inches)</th>
                  <th>Aspect ratio</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>ISO 7810 ID-1 / CR80</strong></td>
                  <td className="mono">85.6 &times; 54.0</td>
                  <td className="mono">3.375 &times; 2.125</td>
                  <td className="mono">1.586 : 1</td>
                </tr>
                <tr>
                  <td><strong>UK / European business card</strong></td>
                  <td className="mono">85.0 &times; 55.0</td>
                  <td className="mono">3.346 &times; 2.165</td>
                  <td className="mono">1.545 : 1</td>
                </tr>
                <tr>
                  <td><strong>US business card</strong></td>
                  <td className="mono">88.9 &times; 50.8</td>
                  <td className="mono">3.50 &times; 2.00</td>
                  <td className="mono">1.750 : 1</td>
                </tr>
                <tr>
                  <td><strong>Australian business card</strong></td>
                  <td className="mono">90.0 &times; 55.0</td>
                  <td className="mono">3.543 &times; 2.165</td>
                  <td className="mono">1.636 : 1</td>
                </tr>
                <tr>
                  <td><strong>Japanese meishi</strong></td>
                  <td className="mono">91.0 &times; 55.0</td>
                  <td className="mono">3.583 &times; 2.165</td>
                  <td className="mono">1.655 : 1</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="slot">
          <div className={s.bandHead}>
            <h2 id="slot" className={s.h2}>Lanyard slot punch specs</h2>
            <p className={s.bandNote}>A slot punched too close to the edge tears; too low, it clips the header.</p>
          </div>
          <div className={s.prose}>
            <p>
              Real-world badge slot punches typically cut a rounded rectangle <strong>13 to 15 mm wide by 3 mm high</strong>, centred horizontally along the top edge and positioned about <strong>3 to 5 mm</strong> down from the edge to the top of the slot. Leave roughly 10 mm of clear space at the top of your layout so text, logos, or portraits stay well clear of the punch and metal clip.
            </p>
            <p>
              In Cardz, whenever the lanyard is turned on, the 3D card and 3D-print exports cut a rounded slot measuring <code>15 &times; 3.2 mm</code> with its centre line <code>6.2 mm</code> below the top edge (leaving <code>4.6 mm</code> of solid material above the slot). Turning the lanyard off removes the slot completely.
            </p>
          </div>
        </section>

        <section className={s.band} aria-labelledby="cardz-model">
          <div className={s.bandHead}>
            <h2 id="cardz-model" className={s.h2}>Exact numbers used inside Cardz</h2>
            <p className={s.bandNote}>Helpful if you are mixing exported GLB, OBJ, or STL files with your own CAD or Blender scene.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Context</th>
                  <th>Dimensions</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>2D canvas design space</strong></td>
                  <td className="mono">1000 &times; 1586 units</td>
                  <td>Short edge is always 1000, long edge 1586 (1 : 1.586 ID-1 ratio).</td>
                </tr>
                <tr>
                  <td><strong>Corner radius slider (0 to 1)</strong></td>
                  <td className="mono">0.5 &ndash; 9.0 mm</td>
                  <td>Calculated as <code>0.5 + corner &times; 8.5 mm</code>. Default 0.4 gives 3.9 mm.</td>
                </tr>
                <tr>
                  <td><strong>On-screen card thickness</strong></td>
                  <td className="mono">0.85 &ndash; 2.60 mm</td>
                  <td>Slightly thicker than real 0.76 mm PVC so the painted edge catches light on screen.</td>
                </tr>
                <tr>
                  <td><strong>3D export (GLB / glTF)</strong></td>
                  <td className="mono">0.0856 &times; 0.054 m</td>
                  <td>World units are centimetres scaled by <code>0.01</code> so files import in metres at true size.</td>
                </tr>
                <tr>
                  <td><strong>3D export (OBJ)</strong></td>
                  <td className="mono">8.56 &times; 5.4 cm</td>
                  <td>Written directly in centimetres. Scale by <code>0.01</code> if your scene uses metres.</td>
                </tr>
                <tr>
                  <td><strong>3D print (STL / 3MF)</strong></td>
                  <td className="mono">85.6 &times; 54 &times; 2.0 mm base</td>
                  <td>Relief rises up to +1.10 mm or sinks to &minus;0.55 mm. Total thickness reaches ~3.1 mm on one raised side.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="faq">
          <div className={s.bandHead}>
            <h2 id="faq" className={s.h2}>Common questions</h2>
          </div>
          <QaList
            items={[
              {
                q: "Are CR80 and ISO 7810 ID-1 the same size?",
                a: <>Yes. CR80 is the card-printing industry name for the ISO/IEC 7810 ID-1 format: 85.60 &times; 53.98 mm (3.375 &times; 2.125 in), the exact size of a standard bank card, driver&rsquo;s licence, or hotel key.</>,
              },
              {
                q: "Why are Cardz cards thicker than 0.76 mm?",
                a: <>On screen, a 0.76 mm edge is barely a pixel wide at viewing distance, so Cardz exaggerates material thickness slightly (0.85 mm for metal, 1.0 mm for PVC, up to 2.6 mm for acrylic) so the edge reads clearly. In 3D print files, the base body is 2.0 mm thick so engraved and pressed details can sink safely into both sides without piercing through the card.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/3d-print-name-badge", "/export-3d-card-blender", "/event-badge-maker"]} />
      </div>

      <StudioCta
        title="Ready to put those dimensions to work?"
        text="Open Cardz to build at true ID-1 proportions with automatic slot geometry, then export straight to Blender or your slicer."
      />
    </div>
  );
}
