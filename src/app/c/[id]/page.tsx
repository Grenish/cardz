import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { CardView } from "@/components/card-view";
import { getCard, ownerHash } from "@/lib/server/cards";

type Props = { params: Promise<{ id: string }> };
const load = cache(getCard);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).id);
  if (!found) return { title: "Card not found" };
  const { fields } = found.card.design;
  const title = fields.name || fields.company || fields.initials;
  const description = [fields.role, fields.company].filter(Boolean).join(", ") || "A card on Cardz";
  const images = found.poster ? [{ url: `/api/assets/${found.poster}`, width: 1200, height: 630, alt: `${title}'s card` }] : undefined;
  return {
    title, description,
    robots: found.card.listed && !found.card.sample ? undefined : { index: false },
    openGraph: { title, description, images }, twitter: { card: "summary_large_image", title, description, images },
  };
}

export default function CardPage({ params }: Props) {
  return <Suspense fallback={null}><Card params={params} /></Suspense>;
}

async function Card({ params }: Props) {
  const found = await load((await params).id);
  if (!found) notFound();
  return <CardView card={found.card} mine={found.owner === (await ownerHash())} />;
}
