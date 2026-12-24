import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";
import { breadcrumbs, jsonLd, SITE_NAME, SITE_URL, siteRef, social, website } from "@/lib/site";

const title = "Make a 3D ID card";
const description = "Type your details, choose the material, print and lanyard, then draw or put stickers on the back. No account needed. Export to GLB, OBJ, STL or 3MF.";

export const metadata: Metadata = {
  title, alternates: { canonical: "/make" }, ...social("/make", title, description),
};

export default function MakePage() {
  const url = `${SITE_URL}/make`;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@graph": [
        website,
        {
          "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, isPartOf: siteRef,
          breadcrumb: breadcrumbs("/make", title), mainEntity: { "@id": `${url}#app` },
        },
        {
          "@type": "WebApplication", "@id": `${url}#app`, url, name: SITE_NAME, description,
          applicationCategory: "DesignApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript",
          offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        },
      ] })} />
      <Studio />
    </>
  );
}
