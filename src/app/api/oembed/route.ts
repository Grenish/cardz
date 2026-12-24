import { getCard } from "@/lib/server/cards";
import { cardCaption, SITE_NAME, SITE_URL } from "@/lib/site";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.has("format") && q.get("format") !== "json") return new Response(null, { status: 501 });
  const url = URL.parse(q.get("url") ?? "");
  const id = url?.pathname.match(/^\/c\/([a-z0-9]{4,16})\/?$/)?.[1];
  if (!url || url.origin !== new URL(SITE_URL).origin || !id) return new Response(null, { status: 404 });
  const found = await getCard(id);
  if (!found || !found.card.listed || found.card.sample) return new Response(null, { status: 404 });

  // A link unfurls without allowing the owner controls to be framed on third-party sites.
  const fits = Number(q.get("maxwidth") ?? 1200) >= 1200 && Number(q.get("maxheight") ?? 630) >= 630;
  const data = {
    type: "link", version: "1.0", title: cardCaption(found.card.design).title,
    provider_name: SITE_NAME, provider_url: SITE_URL,
    ...(found.poster && fits && {
      thumbnail_url: `${SITE_URL}/api/assets/${found.poster}`, thumbnail_width: 1200, thumbnail_height: 630,
    }),
  };
  return new Response(JSON.stringify(data).replace(/</g, "\\u003c"), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
