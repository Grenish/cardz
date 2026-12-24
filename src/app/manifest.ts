import type { MetadataRoute } from "next";
import { SITE_ABOUT, SITE_NAME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME, short_name: SITE_NAME, description: SITE_ABOUT, lang: "en",
    start_url: "/", display: "standalone", theme_color: "#f6f7f8", background_color: "#e3e6e9",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcuts: [{ name: "Make a card", url: "/make" }, { name: "My cards", url: "/mine" }],
  };
}
