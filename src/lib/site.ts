import type { Metadata } from "next";
import { LABELS, type CardDesign } from "@/lib/card/design";

/** Where the site lives, for the absolute addresses that crawlers and link previews need. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/+$/, "");

export const SITE_NAME = "Cardz";
export const SITE_TITLE = "Cardz: design a realistic 3D ID card";
export const SITE_ABOUT = "Design a 3D ID card or business card you can almost hold. Pick leather, foil or steel, add a lanyard, draw on the back, then share it or export it.";
/** Stands in wherever a page has no picture of its own. */
export const SITE_IMAGE = { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "A blue Cardz card held up over rows of other cards in wood, carbon fibre and holographic film" };

/** Structured data as script contents. Names are typed by strangers, so nothing in them may close the tag. */
export const jsonLd = (data: Record<string, unknown>) => ({ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") });

export const wallPath = (page: number) => page === 1 ? "/" : `/?page=${page}`;
export const website = { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/` };
export const siteRef = { "@id": website["@id"] };

export function social(path: string, title: string, description: string, image = SITE_IMAGE): Metadata {
  const url = new URL(image.url, SITE_URL).href;
  const images = [{ ...image, url, type: "image/jpeg", secureUrl: url.startsWith("https:") ? url : undefined }];
  return {
    description,
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** Only the wall caption. A contact pasted into a public caption stays out of discovery too. */
export function cardCaption({ fields: f }: Pick<CardDesign, "fields">) {
  const clean = (value: string) => {
    const normalized = value.normalize("NFKC");
    return /@|(?:\p{Nd}[^\p{L}\p{Nd}]*){6}/u.test(normalized) ||
      [f.email, f.phone].some((contact) => contact && value.includes(contact)) ? "" : value;
  };
  const name = clean(f.name) || clean(f.company) || clean(f.initials) || "3D card";
  const work = [clean(f.role), f.company !== name && clean(f.company)].filter(Boolean).join(" at ");
  return { name, title: work ? `${name}, ${work}` : name };
}

export function cardSummary(design: CardDesign) {
  const { name, title } = cardCaption(design);
  const sides = design.back.items.length ? "Front and back" : "Front";
  const finish = LABELS.finish[design.finish], print = LABELS.print[design.print].toLowerCase();
  const detail = `${finish} with ${print}${design.lanyard.on ? " and a lanyard" : ""}`;
  const alt = `${sides} of ${name}’s card. ${detail}.`;
  return { name, title, alt, detail, description: `${detail}. Turn ${name}’s 3D card over on Cardz or make your own.` };
}

export const breadcrumbs = (path: string, name: string) => ({
  "@type": "BreadcrumbList", "@id": `${SITE_URL}${path}#breadcrumbs`,
  itemListElement: [
    { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
    { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
  ],
});
