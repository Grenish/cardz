import Link from "next/link";
import { landingMetadata } from "@/components/guides/data";
import { Breadcrumbs, QaList, RelatedGuides, StudioCta } from "@/components/guides/parts";
import { jsonLd, SITE_URL } from "@/lib/site";
import s from "@/components/guides/guide.module.css";

const PATH = "/export-3d-card-blender";
export const metadata = landingMetadata(PATH);

export default function ExportBlenderPage() {
  return (
    <div className={s.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "TechArticle",
          headline: "Export a 3D ID card to Blender: GLB, glTF, and OBJ",
          url: `${SITE_URL}${PATH}`,
          description: "Download a true-to-size 3D card and lanyard with baked 2K or 4K PBR textures. Compare GLB, glTF, and OBJ formats, scale, normal maps, and material extensions.",
        })}
      />
      <Breadcrumbs current="Export to Blender" path={PATH} />

      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1 className={s.h1}>Export a 3D ID card to Blender: GLB, glTF, and OBJ</h1>
          <p className={s.lede}>
            Use <strong>GLB</strong> for Blender, game engines, and the web. Cardz bakes its procedural shaders once per pixel inside your browser into standard PBR colour, normal, roughness, and metalness maps at <strong>2K or 4K</strong>, packs them into a single file at true metre scale, and can include the full closed-loop lanyard and cast metal hardware.
          </p>
          <div className={s.actions}>
            <Link href="/make?start=carbon" className="btn">Design and export a card</Link>
            <Link href="/id-card-dimensions" className={s.textLink}>Exact mesh dimensions</Link>
          </div>
        </div>
        <figure className={s.specimen}>
          <img
            fetchPriority="high"
            src="/guides/sample-badge-front.jpg"
            alt="Holographic spine card with repeating text lanyard and black carabiner rendered in 3D"
            width={900}
            height={1125}
            className={s.specimenImg}
          />
          <figcaption className={s.caption}>
            Every part exports cleanly: card front, card back, edge rim, closed strap loop, sewn end or crimp, D-ring, and hook (<Link href="/c/sample03">sample</Link>).
          </figcaption>
        </figure>
      </header>

      <div className={s.factsWrap}>
        <dl className={s.facts}>
          <div className={s.fact}><dt>Recommended format</dt><dd>GLB (glTF 2.0)</dd></div>
          <div className={s.fact}><dt>Texture sizes</dt><dd>2048 px or 4096 px</dd></div>
          <div className={s.fact}><dt>Normal convention</dt><dd>OpenGL (Y+ green up)</dd></div>
          <div className={s.fact}><dt>GLB / glTF scale</dt><dd>Metres (0.0856 &times; 0.054)</dd></div>
        </dl>
      </div>

      <div className={s.body}>
        <section className={`${s.band} ${s.bandFirst}`} aria-labelledby="formats">
          <div className={s.bandHead}>
            <h2 id="formats" className={s.h2}>GLB vs glTF vs OBJ</h2>
            <p className={s.bandNote}>All three carry both faces, your back-side art, and the optional lanyard loop. They differ in how textures and shaders travel.</p>
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Format</th>
                  <th>Output files</th>
                  <th>Scale</th>
                  <th>Material fidelity</th>
                  <th>Best for</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>GLB</strong></td>
                  <td>Single <code>.glb</code> binary</td>
                  <td className="mono">Metres</td>
                  <td>Full PBR + glTF extensions (clearcoat, sheen, specular, IOR, anisotropy, iridescence)</td>
                  <td><strong>Blender</strong>, Godot, Unity, Three.js, AR viewers, web embeds</td>
                </tr>
                <tr>
                  <td><strong>glTF</strong></td>
                  <td><code>.zip</code> with <code>card.gltf</code>, <code>card.bin</code>, <code>textures/</code></td>
                  <td className="mono">Metres</td>
                  <td>Identical to GLB, with loose PNG/JPG textures</td>
                  <td>Editing textures externally or tracking files in Git</td>
                </tr>
                <tr>
                  <td><strong>OBJ</strong></td>
                  <td><code>.zip</code> with <code>card.obj</code>, <code>card.mtl</code>, <code>textures/</code></td>
                  <td className="mono">Centimetres</td>
                  <td>Separate greyscale roughness, metalness, alpha, and <code>norm</code> maps</td>
                  <td>Legacy tools that reject glTF. Blender ignores the fine grain settings in OBJ, so prefer GLB</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.band} aria-labelledby="blender-steps">
          <div className={s.bandHead}>
            <h2 id="blender-steps" className={s.h2}>Importing cleanly into Blender</h2>
            <p className={s.bandNote}>The files follow the glTF 2.0 conventions Blender&rsquo;s built-in importer reads.</p>
          </div>
          <ol className={s.steps}>
            <li className={s.step}>
              <span className={s.stepNum}>01</span>
              <div>
                <p className={s.stepTitle}>Export as GLB at 4K (desktop) or 2K (web / mobile)</p>
                <p className={s.stepText}>In the Cardz studio (or on your owned card page at <code>/c/[id]</code>), click <strong>Export 3D</strong>, choose <strong>GLB</strong>, and decide whether to tick <strong>Include the lanyard</strong>. Pick 4K for close-up Cycles renders or 2K for lighter web and game files.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>02</span>
              <div>
                <p className={s.stepTitle}>File &rarr; Import &rarr; glTF 2.0 (.glb/.gltf)</p>
                <p className={s.stepText}>The card arrives at true physical size (<code>0.0856 &times; 0.054 m</code>, scaled cleanly by <code>0.01</code> on the parent node). You may need to press <code>Numpad .</code> to frame the camera on an object this small.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>03</span>
              <div>
                <p className={s.stepTitle}>Check the Normal Map colour space and strength</p>
                <p className={s.stepText}>Cardz bakes tangent-space normals in <strong>OpenGL convention (green channel pointing up)</strong>, which matches Blender directly. Confirm the normal image node is set to <em>Non-Color</em> and leave strength at <code>1.0</code> unless you want exaggerated relief.</p>
              </div>
            </li>
            <li className={s.step}>
              <span className={s.stepNum}>04</span>
              <div>
                <p className={s.stepTitle}>Add studio lighting or an HDRI</p>
                <p className={s.stepText}>Metallic foils, brushed steel, clearcoat gloss, and iridescent/holographic films only come alive when they have something to reflect. Drop in a softbox HDRI in World Shading to get highlights comparable to the Cardz studio.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className={s.band} aria-labelledby="whats-baked">
          <div className={s.bandHead}>
            <h2 id="whats-baked" className={s.h2}>What Cardz actually bakes into the textures</h2>
            <p className={s.bandNote}>No missing shader nodes, no un-applied procedural noise.</p>
          </div>
          <div className={s.prose}>
            <p>
              Inside the app, materials combine a 2D canvas printing plate with a tiling normal grain in a custom GLSL shader. Because Blender and game engines do not have that shader, the exporter evaluates every pixel once and writes ordinary texture maps:
            </p>
            <ul className={s.list}>
              <li><strong>Base colour</strong> (PNG when compact, or JPEG at quality 0.95 for heavy photographic grain). Rainbow foil bakes subtle spectral tint directly into the base colour since standard viewers rely on environment lighting for diffraction.</li>
              <li><strong>Packed metallic-roughness</strong> (glTF/GLB): roughness in green, metalness in blue, with foil and vinyl cleanly separated from bare paper grain. OBJ writes these as two separate greyscale images.</li>
              <li><strong>Tangent-space normal map</strong> combining both the tiling material grain (fibre, pebble, timber, twill, brushed, flake) and the slope of raised ink, letterpress, stickers, and foil.</li>
              <li><strong>glTF PBR extensions</strong> declared in <code>extensionsUsed</code> when a card needs them: <code>KHR_materials_clearcoat</code>, <code>KHR_materials_sheen</code>, <code>KHR_materials_specular</code>, <code>KHR_materials_ior</code>, <code>KHR_materials_anisotropy</code>, and <code>KHR_materials_iridescence</code>.</li>
              <li><strong>Acrylic transparency</strong>: translucent cards export with <code>alphaMode: &quot;BLEND&quot;</code> in glTF/GLB, or a separate <code>alpha</code> map in OBJ.</li>
            </ul>
            <div className={s.callout}>
              <p className={s.calloutTitle}>Why the OBJ exporter uses <code>norm</code> instead of <code>map_Bump</code></p>
              <p>
                In Wavefront <code>.mtl</code> files, Blender interprets <code>map_Bump</code> as a height image in colour space, which turns normal-mapped cards tilted and dark. Cardz writes the modern <code>norm</code> statement instead, though GLB remains the better choice for Blender because it preserves every PBR extension.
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
                q: "Is the lanyard exported as two dangling straps or a complete loop?",
                a: <>A complete loop. Before writing the file, Cardz settles the card physics and smoothly bridges both strap strands up and over into a neck curve, twisting gently to lie flat, with the woven webbing normal map baked along the length.</>,
              },
              {
                q: "Can I re-export someone else's public card on the wall?",
                a: <>No. Export 3D appears inside the studio (<code>/make</code>) and on the detail page of cards you own (<code>/c/[id]</code> from the browser that published it). You can build your own card and export it right away without even publishing.</>,
              },
              {
                q: "Should I pick GLB or glTF for Three.js or a React website?",
                a: <>Pick GLB. It loads in a single HTTP request, embeds textures directly, and stays compact. Only pick glTF if you want to inspect the JSON, swap texture files manually, or run separate image optimization on the PNG/JPG files.</>,
              },
            ]}
          />
        </section>

        <RelatedGuides paths={["/3d-print-name-badge", "/card-finishes-and-print-effects", "/id-card-dimensions"]} />
      </div>

      <StudioCta
        start="carbon"
        title="Skip modelling a bevelled card from scratch"
        text="Build your card, dial in the materials, and download a ready-to-render GLB at 2K or 4K directly from the browser."
      />
    </div>
  );
}
