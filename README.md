# Cardz

Design a card that looks and moves like a real one, draw on its back, and put it on a public wall.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Nothing else to set up. The first run creates a local database in `.data/` with 20 sample cards, each labelled "Sample".

## Pages

| Path | What it is |
| --- | --- |
| `/` | The wall. Fronts/Backs turns every card over. |
| `/make` | The studio: details, card, back, lanyard, backdrop. Export in 3D. |
| `/c/[id]` | One card. Drag it, turn it over, save the contact, copy the link, or make your own. Its owner can also edit, export and delete it. |
| `/mine` | Cards published from this browser. |
| `/make/[id]` | Edit a card you own. |
| `/guides` | Eight guides, such as `/id-card-dimensions` and `/3d-print-name-badge`. Listed in `src/lib/landings.ts`. |

`/make?start=event-pass` opens the studio with a look already on. The others are `business-card`, `print-badge`, `character` and `carbon`, all in `src/lib/card/presets.ts`.

## Exporting in 3D

**Export 3D** in the studio, or on the page of a card you own. Both faces come along, with the drawings, stickers and notes.

| Format | Use it for |
| --- | --- |
| GLB | Blender, game engines and the web. One file, and the most faithful. |
| glTF | The same, with its pictures as separate files. |
| OBJ | Programs that take neither. Blender ignores the fine surface grain in this one, so use GLB there. |
| STL | 3D printing in one colour. Lettering, art and stickers are raised. |
| 3MF | 3D printing in full colour. |

Models are true to size and can include the lanyard. Print files are the card alone, 2 mm thick before the relief; choose a flat back to print face up without supports.

## Going live

Set two variables on the host, and a third if you like:

- `DATABASE_URL`: any Postgres connection string. Required on serverless hosts; there, use the pooled one (on Neon, the host with `-pooler` in it). The first request creates the tables and the 20 sample cards. The guides link to some of the samples, so to clear them off the wall, hide them instead of deleting them: `update cards set listed = false where sample`.
- `NEXT_PUBLIC_SITE_URL`: the public address, such as `https://cards.example`. Link previews, the sitemap and canonical links are built from it, so set it **before** building. On Vercel it can be left out.
- `INDEXNOW_KEY` (optional): 8 to 128 letters, digits or hyphens that you make up. With it, Bing and other IndexNow search engines are told whenever a card on the wall is published, changed or deleted.

`vercel.json` runs the server code in Singapore, next to the database. If your database is elsewhere, change `sin1` to [the region nearest to it](https://vercel.com/docs/regions#region-list).

Then submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools. Cards on the wall are listed there; link-only cards, samples and private pages ask not to be indexed.

Before opening it to strangers, know that:

- **There are no accounts.** A card belongs to the browser that made it, through an http-only cookie. Clear the cookie and the card can't be edited any more.
- **There is no moderation.** Names, drawings and pictures go straight to the wall. The only limit is 30 new cards an hour per IP address, read from `x-forwarded-for`, so run it behind a proxy that sets that header.

## Link pictures

Every card gets its own picture for when its link is shared, taken in the browser as it is published or saved. There are twelve ways to take it. What someone put on the card usually decides: a photo becomes a billboard, stickers fly off the back, a drawing becomes a mural. The rest are shared out among cards, and the same card always gets the same one. **Try another** in the publish dialog goes through all that suit it, and the choice is remembered.

The pictures of the sample cards and guides in `public/og/` were taken the same way.

## How it works

- `src/lib/card/design.ts`: a card is one small JSON document. Everything else reads from it.
- `src/lib/card/paint/`: draws each face twice on a 2D canvas, once for colour and once for surface (height, roughness, metal). The second plate is what makes foil shine and letterpress sink.
- `src/lib/gl/`: three.js without a wrapper. `material.ts` turns the plates into paper, leather, foil, steel or hologram; `lanyard-geometry.ts` models the strap, join, ring and clip; `shadow.ts` works out soft shadows without a shadow map.
- `src/lib/gl/sim.ts` and `physics.ts`: the lanyard and card as real masses in centimetres and grams, solved 960 times a second whatever the screen's refresh rate, and asleep when still.
- `src/lib/export/`: bakes the plates into ordinary PBR textures and writes GLB, glTF, OBJ, STL and 3MF in the browser. Loaded only when you export.
- `src/lib/gl/shots.ts` and `darkroom.ts`: the link pictures. Each is the average of 40 to 72 exposures with the camera, light and card moved slightly between them, which gives real soft shadows, depth of field and motion blur. Drawn off screen, a few milliseconds at a time.
- `src/lib/gl/wall-stage.ts`: one canvas draws every card in the gallery, only while something is moving.
- `src/lib/server/`: validation, storage, ownership.

Without WebGL, cards fall back to flat drawings and the studio still works.

The material previews in `public/swatch/` are renders from the studio. If you change a material, retake them.
