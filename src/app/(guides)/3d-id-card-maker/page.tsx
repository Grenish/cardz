import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_NAME, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/3d-id-card-maker";
export const metadata = landingMetadata(PATH);

export default function IdCardMakerPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "WebApplication",
          name: `${SITE_NAME} 3D ID card maker`,
          url: `${SITE_URL}${PATH}`,
          applicationCategory: "DesignApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        })}
      />
      <Breadcrumbs current="3D ID card maker" path={PATH} />

      <header className={`${s.hero} ${s.heroWide}`}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>Free 3D ID card maker with lanyard</h1>
          <p className={s.lede}>
            Design both sides of a realistic 3D ID card in your browser. Choose cotton paper, soft-touch, gloss PVC, leather, wood, steel, acrylic, or holographic film, attach a physics-driven lanyard, draw on the back, then share a link or export the 3D model. Free, with no account and no watermark.
          </p>
          <div className={s.actions}>
            <Link href="/make" className="btn">Open the studio</Link>
            <Link href="/card-finishes-and-print-effects" className={s.textLink}>See all 24 finishes</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/studio-desktop.jpg"
            alt="The Cardz studio on desktop with a 3D ID card hanging from a lanyard beside the material, print, and lanyard controls"
            width={1200}
            height={750}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            The live studio at <Link href="/make">/make</Link>. Drag the card to test the light across foil, grain, and clearcoat before you publish or export.
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Proportion</dt><dd>85.6 &times; 54 mm (ID-1)</dd></div>
          <div className={s.fact}><dt>Materials &amp; prints</dt><dd>12 finishes, 12 prints</dd></div>
          <div className={s.fact}><dt>3D exports</dt><dd>GLB, glTF, OBJ, STL, 3MF</dd></div>
          <div className={s.fact}><dt>Account required</dt><dd>None (cookie-owned)</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="different">
          <div className={s.bandHead}>
            <h2 id="different" className={s.h2}>Built as a real object, not a flat template</h2>
            <p className={s.bandNote}>Most mockup tools ask you to design in one app, export a PNG, and paste it onto a rigid rectangle.</p>
          </div>
          <div className={s.wideContent}>
            <div className={s.prose}>
              <p>
                Cardz paints every face twice on a canvas inside your browser: once for colour and once for surface height, roughness, and metalness. That second plate is what makes letterpress sink into cotton paper, spot gloss catch raking light, and foil bridge the grain beneath it.
              </p>
              <p>
                When the lanyard is switched on, the card hangs from a punched <code>15 &times; 3.2 mm</code> slot on real woven webbing with a stitched fold or metal crimp, a D-ring, and your choice of lobster claw, carabiner, bolt snap, or split ring. Motion is solved at 960 steps a second in centimetres and grams, and goes to sleep as soon as the card stops swinging.
              </p>
            </div>
            <div className={s.pair}>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-cotton-front.jpg"
                  alt="Bottle green cotton paper card with gold foil monogram and brass crimped lanyard"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption><strong>Front:</strong> Cotton paper, gold foil monogram, brass crimp join (<Link href="/c/sample01">sample card</Link>).</figcaption>
              </figure>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-leather-back.jpg"
                  alt="Leather card back showing a gold vinyl rosette sticker, label-maker strip, and handwritten note"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption><strong>Back:</strong> Stickers, label-maker strips, drawings, and notes (<Link href="/c/sample10">sample card</Link>).</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className={s.band} aria-labelledby="how">
          <div className={s.bandHead}>
            <h2 id="how" className={s.h2}>Make a card in five steps</h2>
            <p className={s.bandNote}>Everything renders locally, even if WebGL is unavailable (cards fall back to flat drawings).</p>
          </div>
          <ol className={s.steps}>
            <li className={s.step}>
              <span className={s.stepNum}>01</span>
              <div>
                <p className={s.stepTitle}>Add your details and photo</p>
                <p className={s.stepText}>Fill in name, initials, role, company, email, phone, website, and one extra line (handle, city, or booth). Add a photo with frame, circle, arch, or leaf crop in colour, black and white, two-tone, or newsprint halftone.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>02</span>
              <div>
                <p className={s.stepTitle}>Pick a layout and typeface</p>
                <p className={s.stepText}>Switch between nine layouts (Badge, Monogram, Portrait, Poster, Big type, Ticket, Spine, Calling card, and Pass), portrait or landscape orientation, and twelve display typefaces.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>03</span>
              <div>
                <p className={s.stepTitle}>Choose stock, pattern, and print finish</p>
                <p className={s.stepText}>Combine 12 finishes and 12 print effects with one of 11 seeded background patterns (guilloch&eacute;, contour, halftone, rays, circuit, weave, and more), four corner shapes, and six border styles.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>04</span>
              <div>
                <p className={s.stepTitle}>Draw, stick, or add a QR code on the back</p>
                <p className={s.stepText}>Pick one of eight backing papers (blank, ruled, grid, dots, isometric, music, checklist, postcard), then draw with 12 pens, place stickers from the 68-piece library or upload your own, attach notes or label-maker strips, and drop in a custom QR code.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>05</span>
              <div>
                <p className={s.stepTitle}>Configure the lanyard, then share or export</p>
                <p className={s.stepText}>Choose strap width (10, 15, or 20 mm), one of 12 strap patterns including repeating text, stitched or crimped join, and hardware finish. Publish to the public wall, keep it link-only at <code>/c/[id]</code>, or download GLB, glTF, OBJ, STL, or 3MF.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className={s.band} aria-labelledby="limits">
          <div className={s.bandHead}>
            <h2 id="limits" className={s.h2}>What Cardz does not do</h2>
            <p className={s.bandNote}>Worth knowing before you start a project.</p>
          </div>
          <div className={s.wideContent}>
            <div className={s.callout}>
              <p className={s.calloutTitle}>Not for government or official IDs</p>
              <p>
                Cardz is for creative identity cards, studio badges, event prototypes, business cards, and fictional character props. Do not use it to imitate driver&rsquo;s licences, passports, national IDs, transit passes, or workplace credentials you are not authorised to issue.
              </p>
            </div>
            <ul className={s.list}>
              <li><strong>No accounts or logins.</strong> Published cards belong to the browser that created them via an http-only cookie. If you clear your cookies or switch devices, you cannot edit or delete that card.</li>
              <li><strong>No moderation queue.</strong> Names, drawings, and uploaded pictures go straight to the wall if you publish publicly. Use the link-only option when you do not want a card indexed or listed.</li>
              <li><strong>No printing or shipping service.</strong> Cardz creates files for screens, 3D software, and 3D printers; it does not print PVC cards or ship lanyards.</li>
              <li><strong>No NFC programming, team workspaces, or bulk CSV import.</strong> Cards are designed one at a time in the browser.</li>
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
                q: "Is Cardz really free and watermark-free?",
                a: <>Yes. Designing, publishing to the wall, sharing at <code>/c/[id]</code>, saving a contact file, and exporting GLB, glTF, OBJ, STL, or 3MF are all free with no watermarks or sign-up wall. The only server limit is 30 new cards per hour per IP address.</>,
              },
              {
                q: "Can I keep a card private instead of putting it on the wall?",
                a: <>Yes. When you publish in the studio, you can leave the card off the public wall so it is link-only. Link-only cards ask search engines not to index them and are excluded from the sitemap.</>,
              },
              {
                q: "What happens if I lose my browser cookie?",
                a: <>Because there are no accounts, the published card remains viewable at its link, but you will no longer be able to edit, export from the owner view, or delete it from that browser. Export your 3D files before clearing browser data if you need to keep them.</>,
              },
              {
                q: "Does it work on a phone or without WebGL?",
                a: <>Yes. The studio and card pages run on phones (defaulting to 2K textures during 3D export to stay within mobile memory). If WebGL is unavailable, cards fall back to flat drawings and you can still edit and publish.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/card-finishes-and-print-effects", "/id-card-dimensions", "/export-3d-card-blender"]} />
      </div>

      <StudioCta
        title="Start with a blank card or roll the dice"
        text="Open the studio to test materials, type, and strap combinations live. Hit surprise me if you want a head start."
      />
    </div>
  );
}
