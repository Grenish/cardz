import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CardView } from "@/components/card-view";
import { getCard, olderCard, ownerHash } from "@/lib/server/cards";
import { breadcrumbs, cardSummary, jsonLd, SITE_URL, siteRef, social, website } from "@/lib/site";

type Props = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => {
  const found = await getCard(id);
  if (!found) notFound();
  const { card, poster } = found, path = `/c/${card.id}`;
  const summary = cardSummary(card.design);
  const url = poster ? `/api/assets/${poster}` : card.sample ? `/og/${card.id}.jpg` : null;
  const image = url ? { url, width: 1200, height: 630, alt: summary.alt } : undefined;
  return { ...found, ...summary, path, image, listed: card.listed && !card.sample };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, description, image, path, listed } = await load((await params).id);
  const discovery = `/api/oembed?url=${encodeURIComponent(SITE_URL + path)}`;
  return {
    title, ...social(path, title, description, image),
    alternates: {
      canonical: path,
      types: listed ? { "application/json+oembed": [{ url: discovery, title }] } : undefined,
    },
    robots: listed ? { "max-image-preview": "large" } : { index: false },
  };
}

export default async function CardPage({ params }: Props) {
  const { card, owner, updated, title, name, path, description, detail, image, listed } = await load((await params).id);
  const url = SITE_URL + path, picture = image && {
    "@type": "ImageObject", "@id": `${url}#image`, contentUrl: SITE_URL + image.url,
    width: image.width, height: image.height, encodingFormat: "image/jpeg", caption: image.alt,
  };
  const mine = owner === (await ownerHash());
  return (
    <>
      {listed && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@graph": [
        website,
        {
          "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, isPartOf: siteRef,
          breadcrumb: breadcrumbs(path, name), primaryImageOfPage: picture, mainEntity: { "@id": `${url}#card` },
        },
        {
          "@type": "CreativeWork", "@id": `${url}#card`, name: title, url, dateCreated: card.createdAt,
          dateModified: updated, image: picture && { "@id": picture["@id"] },
        },
      ] })} />}
      <CardView card={card} detail={detail} mine={mine} image={image} older={listed && !mine ? await olderCard(card) : undefined} />
    </>
  );
}
