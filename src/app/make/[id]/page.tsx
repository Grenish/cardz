import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Studio } from "@/components/studio/studio";
import { getCard, ownerHash } from "@/lib/server/cards";

export const metadata: Metadata = { title: "Edit card", robots: { index: false } };
type Props = { params: Promise<{ id: string }> };

export default function EditPage({ params }: Props) {
  return <Suspense fallback={null}><Edit params={params} /></Suspense>;
}

async function Edit({ params }: Props) {
  const found = await getCard((await params).id);
  // Someone else's card is indistinguishable from a missing one.
  if (!found || found.owner !== (await ownerHash())) notFound();
  return <Studio key={found.card.id} card={found.card} />;
}
