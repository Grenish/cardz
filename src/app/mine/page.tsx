import type { Metadata } from "next";
import { Mine } from "@/components/gallery";
import { listMine } from "@/lib/server/cards";

export const metadata: Metadata = { title: "My cards", robots: { index: false } };

export default async function MinePage() {
  return <Mine cards={await listMine()} />;
}
