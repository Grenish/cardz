import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Studio } from "@/components/studio/studio";
import { getCard, ownerHash } from "@/lib/server/cards";

export const metadata: Metadata = { title: "Edit card", robots: { index: false } };
type Props = { params: Promise<{ id: string }> };

export default async function EditPage({ params }: Props) {
  const found = await getCard((await params).id);
  // Someone else's card is indistinguishable from a missing one.
  if (!found || found.owner !== (await ownerHash())) notFound();
  return <Studio key={found.card.id} card={found.card} />;
}
