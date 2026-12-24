import type { Metadata } from "next";
import { Suspense } from "react";
import { Mine } from "@/components/gallery";
import { Header } from "@/components/header";
import { listMine } from "@/lib/server/cards";

export const metadata: Metadata = { title: "My cards", robots: { index: false } };

export default function MinePage() {
  return <Suspense fallback={<Header />}><Cards /></Suspense>;
}

async function Cards() {
  return <Mine cards={await listMine()} />;
}
