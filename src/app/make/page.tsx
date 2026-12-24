import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = { title: "Make a card" };

export default function MakePage() {
  return <Studio />;
}
