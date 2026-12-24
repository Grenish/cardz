import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Not all of /api: link previews fetch their pictures from /api/assets. Private pages stay
    // crawlable on purpose, because a crawler has to open one to see that it says noindex.
    rules: { userAgent: "*", allow: "/", disallow: "/api/cards" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
