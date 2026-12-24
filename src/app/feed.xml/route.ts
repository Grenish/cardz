import { latestCards } from "@/lib/server/cards";
import { documentXml, xml } from "@/lib/server/xml";
import { cardCaption, SITE_NAME, SITE_URL } from "@/lib/site";

export async function GET() {
  const cards = await latestCards();
  const items = cards.map((card) => {
    const { title } = cardCaption(card);
    const link = xml(`${SITE_URL}/c/${card.id}`);
    return `<item><title>${xml(title)}</title><link>${link}</link><guid>${link}</guid>
<pubDate>${new Date(card.created_at).toUTCString()}</pubDate></item>`;
  });
  return documentXml(`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${SITE_NAME}</title><link>${xml(SITE_URL)}/</link><description>New cards on the public wall</description>
<atom:link href="${xml(SITE_URL)}/feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
</channel></rss>`, "application/rss+xml");
}
