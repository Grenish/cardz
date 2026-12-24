import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/lib/card/fonts";
import "./globals.css";

const base = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: "Cardz", template: "%s · Cardz" },
  description: "Make a card you can almost hold. Foil it, letterpress it, hang it on a lanyard, draw on the back, and put it on the wall.",
};

export const viewport: Viewport = { themeColor: "#f6f7f8", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
