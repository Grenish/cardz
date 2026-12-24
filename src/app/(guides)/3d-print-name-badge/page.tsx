import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { PrintReliefDiagram } from "@/components/guides/diagrams";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/3d-print-name-badge";
export const metadata = landingMetadata(PATH);

export default function PrintNameBadgePage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "3D print an ID card or name badge: STL and 3MF guide",
          url: `${SITE_URL}${PATH}`,
          description: "Export your card design as a watertight STL or full-colour 3MF with raised lettering, a flat-back option, and a cut lanyard slot, plus slicer tips.",
        })}
      />
      <Breadcrumbs current="3D print STL & 3MF" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>3D print an ID card or name badge: STL and 3MF guide</h1>
          <p className={s.lede}>
            Cardz turns your entire card design, including typography, patterns, hand drawings, stickers, and foil marks, into one sealed, watertight solid in millimetres. Choose <strong>STL</strong> for home FDM printers (with a flat-back option for support-free printing) or <strong>3MF</strong> for full-colour print services.
          </p>
          <div className={s.actions}>
            <Link href="/make?start=print-badge" className="btn">Design a printable badge</Link>
            <Link href="/id-card-dimensions" className={s.textLink}>Slot and thickness specs</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-steel-back.jpg"
            alt="Brushed steel card back with high-contrast red and black bicycle drawing"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            High-contrast ink, drawings, and stickers automatically become raised relief in the exported STL or 3MF solid (<Link href="/c/sample09">sample card</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Base thickness</dt><dd>2.0 mm solid</dd></div>
          <div className={s.fact}><dt>Front / back relief</dt><dd>&minus;0.55 to +1.10 mm</dd></div>
          <div className={s.fact}><dt>Outline &amp; slot</dt><dd>85.6 &times; 54 mm, 15 &times; 3.2 mm</dd></div>
          <div className={s.fact}><dt>Lanyard strap</dt><dd>Excluded from prints</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="relief">
          <div className={s.bandHead}>
            <h2 id="relief" className={s.h2}>How flat art becomes raised relief</h2>
            <p className={s.bandNote}>A single-colour printer cannot see ink, so Cardz translates contrast and print depth into geometry.</p>
          </div>
          <div className={s.wideContent}>
            <PrintReliefDiagram />
            <div className={s.prose}>
              <p>
                Cardz compares every pixel on a face against the bare card stock (sampled at 20 pixels per millimetre, meshed down to a 0.1 mm adaptive grid that collapses flat areas into large triangles). Higher contrast against the stock raises further above the <code>2.0 mm</code> body, up to <strong>+1.10 mm</strong>. Letterpress and laser-engraved marks sink down into the card, to a maximum depth of <strong>&minus;0.55 mm</strong>.
              </p>
              <p>
                When the lanyard is switched on, the <code>15 &times; 3.2 mm</code> slot is punched straight through the solid so you can clip on a real lanyard or badge reel after printing. The flexible strap itself is omitted from STL and 3MF files.
              </p>
            </div>
          </div>
        </section>

        <section className={s.band} aria-labelledby="stl-vs-3mf">
          <div className={s.bandHead}>
            <h2 id="stl-vs-3mf" className={s.h2}>STL vs 3MF: which to download</h2>
            <p className={s.bandNote}>Important distinction if you slice on Bambu Studio, OrcaSlicer, or PrusaSlicer.</p>
          </div>
          <div className={s.wideContent}>
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Format</th>
                    <th>What&rsquo;s inside</th>
                    <th>Flat back?</th>
                    <th>Best printer / slicer</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>STL</strong></td>
                    <td>Watertight binary mesh in millimetres (no colour data)</td>
                    <td>Recommended for FDM</td>
                    <td>Any home FDM or resin printer. Use a <em>pause at layer</em> colour swap on FDM to make raised text pop.</td>
                  </tr>
                  <tr>
                    <td><strong>3MF</strong></td>
                    <td>Same watertight mesh + embedded <code>front.png</code> / <code>back.png</code> textures (3MF Materials <code>m:texture2d</code>) + edge colour</td>
                    <td>Either option</td>
                    <td>Full-colour industrial printers &amp; print services (PolyJet, HP MJF Colour, Mimaki).</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className={s.callout}>
              <p className={s.calloutTitle}>Note on Bambu Studio, PrusaSlicer, and OrcaSlicer</p>
              <p>
                Cardz&rsquo;s 3MF file uses the 3MF Materials &amp; Properties extension (<code>m:texture2d</code>) to wrap continuous photo-resolution colour maps onto both sides, designed for true full-colour printers and print services. Home multi-filament slicers (AMS/MMU) work from discrete painted triangles or separate solid bodies rather than continuous 2D image textures, so they will import the geometry cleanly as a single colour. For multi-colour home printing, download the <strong>flat-back STL</strong> and insert a filament change right where the raised lettering begins.
              </p>
            </div>
          </div>
        </section>

        <section className={s.band} aria-labelledby="slicer">
          <div className={s.bandHead}>
            <h2 id="slicer" className={s.h2}>Slicer tips for crisp printed badges</h2>
            <p className={s.bandNote}>Small tweaks that keep fine typography legible on a 0.4 mm nozzle.</p>
          </div>
          <ol className={s.steps}>
            <li className={s.step}>
              <span className={s.stepNum}>01</span>
              <div>
                <p className={s.stepTitle}>Choose Flat back for FDM printers</p>
                <p className={s.stepText}>In the Export 3D dialog, switch <strong>Raised detail</strong> to <strong>Flat back</strong>. The back sits flush against your build plate with zero supports needed. Save <em>Both sides raised</em> for resin printers or full-colour print services.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>02</span>
              <div>
                <p className={s.stepTitle}>Print at 0.12 to 0.16 mm layer height</p>
                <p className={s.stepText}>A finer layer height gives cleaner steps on small raised text and engraved edges. Enable <em>Arachne</em> wall generation (default in modern PrusaSlicer, OrcaSlicer, and Bambu Studio) so thin strokes stay intact.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>03</span>
              <div>
                <p className={s.stepTitle}>Pick PETG for worn badges, PLA for desks</p>
                <p className={s.stepText}>PLA prints crisply for indoor events and display pieces, but it warps in hot cars. PETG resists heat and flexes slightly instead of snapping at the lanyard slot if someone tugs on it.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>04</span>
              <div>
                <p className={s.stepTitle}>Swap filament at the top of the 2.0 mm base</p>
                <p className={s.stepText}>Preview the layers in your slicer, scrub to the first layer above <code>2.0 mm</code> where the lettering separates from the flat card face, and insert a colour change. Two contrasting filaments make badges read across a room.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className={s.band} aria-labelledby="tips">
          <div className={s.bandHead}>
            <h2 id="tips" className={s.h2}>Design tips before exporting</h2>
          </div>
          <div className={s.prose}>
            <ul className={s.list}>
              <li><strong>Keep strong light-vs-dark contrast.</strong> Relief height follows perceptual colour distance from the stock, so bold dark text on light stock (or vice versa) produces the cleanest step height.</li>
              <li><strong>Turn off busy background patterns for small nozzles.</strong> Guilloch&eacute; and fine halftones look great on screen and on resin, but on a 0.4 mm FDM nozzle they turn into thin specks. Set pattern to <em>None</em> and use bold fonts (Alfa Slab, Big Shoulders, Mona).</li>
              <li><strong>Mind white text on a dark panel.</strong> Because contrasting areas rise up, inverted white lettering inside a dark panel prints as recessed letters inside a raised block.</li>
              <li><strong>Mount with magnets if you turn the lanyard off.</strong> Print flat-back with the slot removed, then glue a neodymium magnet bar to the rear (double-check polarity before the glue sets) so the badge never pokes holes in fabric.</li>
            </ul>
          </div>
        </section>

        <section className={s.band} aria-labelledby="faq">
          <div className={s.bandHead}>
            <h2 id="faq" className={s.h2}>Common questions</h2>
          </div>
          <QaList
            items={[
              {
                q: "Why does STL say it has no units?",
                a: <>The STL specification stores raw coordinates without a unit flag, though every modern slicer assumes millimetres. Cardz writes all coordinates directly in millimetres so your card drops onto the build plate at 85.6 &times; 54 mm.</>,
              },
              {
                q: "What if a photo makes the mesh too large?",
                a: <>Cardz starts at a 0.1 mm grid step and automatically steps back to 0.14 mm or 0.2 mm only if a very detailed photograph pushes the mesh past 1.4 million triangles. If it still exceeds that limit, simplify the background pattern or switch the photo tone to two-tone or black and white.</>,
              },
              {
                q: "Can I order a printed card directly from Cardz?",
                a: <>No. Cardz has no printing service. Download the STL for your own printer or send the 3MF to a third-party full-colour 3D print service.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/id-card-dimensions", "/export-3d-card-blender", "/character-and-cosplay-badges"]} />
      </div>

      <StudioCta
        start="print-badge"
        title="Turn a card design into a physical print"
        text="Design with high contrast, pick a bold typeface, switch off fine patterns if printing on FDM, and export a flat-back STL straight from the browser."
      />
    </div>
  );
}
