import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/character-and-cosplay-badges";
export const metadata = landingMetadata(PATH);

export default function CharacterBadgesPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "Make a fictional ID card or cosplay badge",
          url: `${SITE_URL}${PATH}`,
          description: "Build character IDs, fictional press passes, and tabletop RPG prop badges with two-sided lore notes, stickers, custom strap text, and 3D sharing or export.",
        })}
      />
      <Breadcrumbs current="Character & cosplay badges" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>Make a fictional ID card or cosplay badge</h1>
          <p className={s.lede}>
            Design an in-universe press pass, research station badge, guild card, or tabletop RPG character ID that looks lived-in on both sides. Upload a portrait with vintage tones, print your fictional agency across the lanyard, and cover the back with handwritten notes, masking tape, label-maker tags, and vinyl stickers.
          </p>
          <div className={s.actions}>
            <Link href="/make?start=character" className="btn">Create a character badge</Link>
            <Link href="/" className={s.textLink}>See examples on the wall</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-acrylic-front.jpg"
            alt="Translucent blue acrylic research station badge hanging from a repeating text lanyard"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Translucent acrylic card with contour lines and a custom repeating strap text lanyard (<Link href="/c/sample11">inspect in 3D</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Photo tones</dt><dd>Colour, mono, duo, dots</dd></div>
          <div className={s.fact}><dt>Stickers</dt><dd>68 built-in + custom</dd></div>
          <div className={s.fact}><dt>Back pens</dt><dd>12 (incl. neon &amp; spray)</dd></div>
          <div className={s.fact}><dt>Note slips</dt><dd>Sticky, tape, label maker</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="boundary">
          <div className={s.bandHead}>
            <h2 id="boundary" className={s.h2}>Fictional worlds only</h2>
            <p className={s.bandNote}>A plain boundary before anything else.</p>
          </div>
          <div className={s.callout}>
            <p className={s.calloutTitle}>Do not make fake government or real-world official IDs</p>
            <p>
              Cardz is meant for original characters, tabletop RPGs, game jams, theatre props, and cosplay from invented organisations. Never use it to imitate driver&rsquo;s licences, passports, national ID cards, student IDs for real schools, police badges, or real press credentials.
            </p>
          </div>
        </section>

        <section className={s.band} aria-labelledby="recipes">
          <div className={s.bandHead}>
            <h2 id="recipes" className={s.h2}>Recipes by genre</h2>
            <p className={s.bandNote}>Small material and hardware swaps sell a setting faster than extra text.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Setting</th>
                  <th>Stock &amp; print</th>
                  <th>Pattern &amp; shape</th>
                  <th>Back-side details</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Sci-fi lab or orbital crew</strong></td>
                  <td>Acrylic or carbon fibre + rainbow/silver foil</td>
                  <td>Circuit or contour lines, cut corners, oil-slick carabiner</td>
                  <td>Grid or isometric paper, QR code linking to character sheet, label-maker clearance note</td>
                </tr>
                <tr>
                  <td><strong>Noir or 1970s press pass</strong></td>
                  <td>Cotton paper + flat ink or letterpress</td>
                  <td>Guilloch&eacute; or rays, ticket notches, newsprint portrait crop</td>
                  <td>Postcard or ruled backing, pencil doodles, coffee/stamp sticker, handwritten lead</td>
                </tr>
                <tr>
                  <td><strong>Guild, workshop, or fantasy</strong></td>
                  <td>Leather or wood + gold foil or laser engraved</td>
                  <td>No pattern, stitched border, brass crimp + split ring</td>
                  <td>Music or blank paper, wax-like rosette sticker in gold vinyl, brief motto</td>
                </tr>
                <tr>
                  <td><strong>Music, zine, or arcade OC</strong></td>
                  <td>Glitter or holographic + black or colour foil</td>
                  <td>Halftone or terrazzo, scooped corners, wide check strap</td>
                  <td>Neon or spray-paint tags, holographic/glitter vinyl stickers, sticky note reminder</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="backside">
          <div className={s.bandHead}>
            <h2 id="backside" className={s.h2}>Tell the story on the back</h2>
            <p className={s.bandNote}>A clean front establishes who the character claims to be. The back shows who they actually are.</p>
          </div>
          <div className={s.wideContent}>
            <div className={s.prose}>
              <p>
                Every sticker can be placed with a glossy, matte, holographic, glitter, or gold foil vinyl finish, or toggled to <strong>bare</strong> to cut off the white border. Notes can sit directly on the card, on a sticky note, across masking tape, or embossed onto a raised label-maker strip in nine handwriting and display faces.
              </p>
              <p>
                For cosplay photos or game scenes, you can also export the finished badge as a <strong>GLB</strong> with the lanyard loop included and drop it into Blender, or export a flat-back <strong>STL</strong> to 3D print a rigid prop base you can paint and hang from a real strap.
              </p>
            </div>
            <div className={s.pair}>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-steel-back.jpg"
                  alt="Brushed steel card back with a hand-drawn red and black bicycle sketch and marker note"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption>Marker sketch and handwritten number on brushed steel (<Link href="/c/sample09">sample card</Link>).</figcaption>
              </figure>
              <figure className={s.figure}>
                <img
                  src="/guides/sample-leather-back.jpg"
                  alt="Leather card back with gold vinyl rosette sticker, green label-maker strip, and note"
                  width={900}
                  height={1125}
                  loading="lazy"
                />
                <figcaption>Gold vinyl sticker, raised label-maker strip, and script note on leather (<Link href="/c/sample10">sample card</Link>).</figcaption>
              </figure>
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
                q: "Can I link an OC wiki or Toyhouse page from the card?",
                a: <>Yes. Put the link in the card&rsquo;s website field or encode it as a QR code on the back so people viewing your shared <code>/c/[id]</code> card can scan or tap through.</>,
              },
              {
                q: "Can I upload my own character art or guild emblem as a sticker?",
                a: <>Yes. Both the front portrait slot and the back sticker drawer accept custom image uploads. You can apply colour, black-and-white, two-tone, or newsprint halftone tones to the front photo, and choose a vinyl finish for back stickers.</>,
              },
              {
                q: "How do I physically make a cosplay badge without ordering PVC bulk?",
                a: <>Save the front and back as images from the Publish dialog, print them on cardstock at the size in our <Link href="/id-card-dimensions">ID-1 guide</Link>, glue both sides onto an expired gift card or hotel key for rigidity, and seal it in a laminating pouch before punching a slot.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/card-finishes-and-print-effects", "/3d-print-name-badge", "/export-3d-card-blender"]} />
      </div>

      <StudioCta
        start="character"
        title="Build a prop worth flipping over"
        text="Give your character a badge with texture on the front and secrets scribbled on the back."
      />
    </div>
  );
}
