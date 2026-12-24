import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Footer } from "@/components/footer";
import { Gallery } from "@/components/gallery";
import { listWall } from "@/lib/server/cards";
import { cardCaption, jsonLd, SITE_ABOUT, SITE_TITLE, SITE_URL, siteRef, social, wallPath, website } from "@/lib/site";

type Props = { searchParams: Promise<{ page?: string | string[] }> };

const load = cache(async (value: string | string[] = "1") => {
  if (typeof value !== "string" || !/^[1-9]\d{0,8}$/.test(value)) notFound();
  const page = Number(value), { cards, next } = await listWall(null, page);
  if (page > 1 && !cards.length) notFound();
  const title = page === 1 ? SITE_TITLE : `3D card wall, page ${page}`;
  return { page, cards, next, title, path: wallPath(page) };
});

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page, title, path } = await load((await searchParams).page);
  return {
    title: page === 1 ? { absolute: title } : title, ...social(path, title, SITE_ABOUT),
    alternates: { canonical: path, types: { "application/rss+xml": [{ url: "/feed.xml", title: "New cards on Cardz" }] } },
  };
}

export default async function Home({ searchParams }: Props) {
  const { page, cards, next, title, path } = await load((await searchParams).page);
  const url = new URL(path, SITE_URL).href;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@graph": [
        website,
        {
          "@type": "CollectionPage", "@id": `${url}#page`, url, name: title, isPartOf: siteRef,
          mainEntity: {
            "@type": "ItemList", "@id": `${url}#cards`,
            itemListElement: cards.filter((card) => !card.sample).map((card, i) => ({
              "@type": "ListItem", position: i + 1, name: cardCaption(card.design).title, url: `${SITE_URL}/c/${card.id}`,
            })),
          },
        },
      ] })} />
      <Gallery key={page} page={page} cards={cards} next={next} />
      <Footer />
    </>
  );
}
