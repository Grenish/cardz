import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/3d-business-card-maker";
export const metadata = landingMetadata(PATH);

export default function BusinessCardMakerPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "3D business card maker with QR code and vCard",
          url: `${SITE_URL}${PATH}`,
          description: "Make a two-sided 3D business card with cotton stock, letterpress, foil, and a QR code on the back, plus a shareable link and .vcf vCard download.",
        })}
      />
      <Breadcrumbs current="3D business card maker" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>3D business card maker with QR code and vCard</h1>
          <p className={s.lede}>
            Turn a business card off the lanyard, switch to landscape calling-card proportions, pick cotton paper with letterpress or foil, and put a scannable QR code on the back. Every published card gets a shareable 3D link with a one-tap <code>.vcf</code> vCard contact download, without creating an account.
          </p>
          <div className={s.actions}>
            <Link href="/make?start=business-card" className="btn">Design a business card</Link>
            <Link href="/card-finishes-and-print-effects" className={s.textLink}>Compare paper and foil</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-calling-front.jpg"
            alt="Landscape cotton paper calling card set in Bodoni with letterpress ink and a red painted edge"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Landscape cotton card with letterpress printing and no lanyard (<Link href="/c/sample12">inspect in 3D</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Contact file</dt><dd>vCard 3.0 (.vcf)</dd></div>
          <div className={s.fact}><dt>Back QR code</dt><dd>Custom data &amp; colour</dd></div>
          <div className={s.fact}><dt>Orientation</dt><dd>Portrait or landscape</dd></div>
          <div className={s.fact}><dt>Subscription</dt><dd>None, free forever</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="compare">
          <div className={s.bandHead}>
            <h2 id="compare" className={s.h2}>How it compares to digital card apps and QR tools</h2>
            <p className={s.bandNote}>Each solves a different piece. Know which trade-off fits your work.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Approach</th>
                  <th>Account / cost</th>
                  <th>Visual card</th>
                  <th>Contact saving</th>
                  <th>Editable later?</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Cardz</strong></td>
                  <td>No account, free</td>
                  <td>Two-sided 3D card with real materials and back art</td>
                  <td>Button downloads <code>.vcf</code> + optional back QR code</td>
                  <td>Yes, from the same browser cookie</td>
                </tr>
                <tr>
                  <td><strong>Static QR generator</strong></td>
                  <td>Usually free, no account</td>
                  <td>Plain QR image only</td>
                  <td>Phone camera saves vCard offline</td>
                  <td>No, data is baked into the pixels</td>
                </tr>
                <tr>
                  <td><strong>Hosted digital card app</strong></td>
                  <td>Account required; often paid tiers</td>
                  <td>Flat mobile profile page</td>
                  <td>Hosted contact button &amp; analytics</td>
                  <td>Yes, from any device via login</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="setup">
          <div className={s.bandHead}>
            <h2 id="setup" className={s.h2}>How to set up a shareable calling card</h2>
            <p className={s.bandNote}>Four choices make a business card read cleanly on both desktop and phone.</p>
          </div>
          <ol className={s.steps}>
            <li className={s.step}>
              <span className={s.stepNum}>01</span>
              <div>
                <p className={s.stepTitle}>Turn the lanyard off and flip to landscape</p>
                <p className={s.stepText}>Switching the lanyard off removes the top punch slot and gives you clean corners. Landscape orientation matches the classic calling-card silhouette, sized to ISO ID-1 (85.6 &times; 54 mm).</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>02</span>
              <div>
                <p className={s.stepTitle}>Choose Calling card or Monogram layout</p>
                <p className={s.stepText}>Fill in name, role, company, email, phone, and website. As soon as any of email, phone, or website is present, your published card page shows a <strong>Save contact</strong> button that generates a vCard 3.0 <code>.vcf</code> file on the spot.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>03</span>
              <div>
                <p className={s.stepTitle}>Paint the edge and keep the finish disciplined</p>
                <p className={s.stepText}>Painted edges appear on cotton paper, soft-touch, gloss PVC, leather, and glitter. For classic restraint, pair cotton paper with letterpress or blind emboss, or pair dark soft-touch stock with gold, silver, or copper foil.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>04</span>
              <div>
                <p className={s.stepTitle}>Add a QR code (and a human touch) on the back</p>
                <p className={s.stepText}>Drop a QR code on the back pointing to your website, portfolio, or booking link. Keep strong contrast between the QR code colour and the back paper colour so phone cameras focus quickly.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className={s.band} aria-labelledby="vcard">
          <div className={s.bandHead}>
            <h2 id="vcard" className={s.h2}>What goes into the .vcf file</h2>
            <p className={s.bandNote}>Generated directly in the visitor&rsquo;s browser when they click Save contact.</p>
          </div>
          <div className={s.prose}>
            <p>
              Cardz builds a standards-compliant <code>VERSION:3.0</code> vCard containing your structured name (<code>N</code> and <code>FN</code>), company (<code>ORG</code>), job title (<code>TITLE</code>), email (<code>EMAIL;TYPE=INTERNET</code>), phone (<code>TEL</code>), and website (<code>URL</code>). Empty fields are omitted, and <code>https://</code> is added automatically if you omit the scheme on your website.
            </p>
            <p>
              If you also need a 3D spinning card for a portfolio hero, product pitch, or Blender render, open <strong>Export 3D</strong> on your card and download a GLB at 2K or 4K resolution with the lanyard turned off.
            </p>
            <div className={s.callout}>
              <p className={s.calloutTitle}>Remember the size difference before printing on paper</p>
              <p>
                Cardz uses ISO 7810 ID-1 proportions (<code>85.6 &times; 54 mm</code>, about <code>3.375 &times; 2.125 in</code>), which is standard for PVC and ID cards. Traditional US business cards are slightly wider (<code>88.9 &times; 50.8 mm</code> / 3.5 &times; 2 in) and European business cards are <code>85 &times; 55 mm</code>. See the <Link href="/id-card-dimensions">dimensions guide</Link> for exact comparisons.
              </p>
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
                q: "Can I add NFC tap-to-share?",
                a: <>Cardz does not sell or program physical NFC cards. You can, however, write your published <code>/c/[id]</code> link onto any blank NFC sticker or card using a free phone NFC writer app so tapping opens your 3D card and contact button.</>,
              },
              {
                q: "Do I have to list my phone number and email on the public wall?",
                a: <>No. Leave the wall toggle off when publishing to create a link-only card that stays off the wall and asks search engines not to index it. Or skip publishing altogether and export the card as a 3D GLB file for your own website.</>,
              },
              {
                q: "Can I export a 2D print PDF with bleed marks?",
                a: <>No. Cardz exports 3D model files (GLB, glTF, OBJ) and 3D-printable solids (STL, 3MF), not CMYK print PDFs with crop marks.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/card-finishes-and-print-effects", "/export-3d-card-blender", "/id-card-dimensions"]} />
      </div>

      <StudioCta
        start="business-card"
        title="Build a calling card people flip over"
        text="Turn the lanyard off, pick cotton or soft-touch stock, and put a QR code or sketch on the back."
      />
    </div>
  );
}
