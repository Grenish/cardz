import { LANDINGS } from "@/lib/landings";
import { listPublic, publicCount } from "@/lib/server/cards";
import { documentXml, xml } from "@/lib/server/xml";
import { SITE_URL } from "@/lib/site";

const NS = "http://www.sitemaps.org/schemas/sitemap/0.9";
const SIZE = 8000;

function entry(path: string, updated?: string, image?: string) {
  const lastmod = updated ? `<lastmod>${xml(updated)}</lastmod>` : "";
  const picture = image ? `<image:image><image:loc>${xml(new URL(image, SITE_URL).href)}</image:loc></image:image>` : "";
  return `<url><loc>${xml(new URL(path, SITE_URL).href)}</loc>${lastmod}${picture}</url>`;
}

export async function GET(req: Request) {
  const part = new URL(req.url).searchParams.get("part");
  // Keep every sitemap at the site root. Part zero covers pages without a card.
  if (part === null) {
    const count = Math.ceil(await publicCount() / SIZE);
    const maps = Array.from({ length: count + 1 }, (_, i) =>
      `<sitemap><loc>${xml(SITE_URL)}/sitemap.xml?part=${i}</loc></sitemap>`);
    return documentXml(`<sitemapindex xmlns="${NS}">\n${maps.join("\n")}\n</sitemapindex>`);
  }
  if (!/^(0|[1-9]\d{0,4})$/.test(part)) return new Response(null, { status: 404 });
  const entries = part === "0" ? [entry("/"), entry("/make"), ...LANDINGS.map((l) => entry(l.path, l.updated, l.image))] :
    (await listPublic(SIZE, (Number(part) - 1) * SIZE)).map((c) =>
      entry(`/c/${c.id}`, new Date(c.updated_at).toISOString(), c.poster ? `/api/assets/${c.poster}` : undefined));
  if (!entries.length) return new Response(null, { status: 404 });
  return documentXml(`<urlset xmlns="${NS}" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join("\n")}\n</urlset>`);
}
