import "server-only";
import { after } from "next/server";
import { SITE_URL } from "@/lib/site";

export function indexNowKey() {
  const key = process.env.INDEXNOW_KEY;
  return key && /^[a-zA-Z0-9-]{8,128}$/.test(key) && SITE_URL.startsWith("https://") ? key : null;
}

/** Explicit opt-in. Never send a link-only URL, even on removal from the wall. */
export function notifyPublicCard(id: string) {
  const key = indexNowKey();
  if (!key) return;
  after(async () => {
    try {
      const response = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          host: new URL(SITE_URL).host, key, keyLocation: `${SITE_URL}/indexnow.txt`,
          urlList: [`${SITE_URL}/c/${id}`],
        }),
      });
      if (!response.ok) console.warn("IndexNow returned", response.status);
    } catch { console.warn("IndexNow notification failed"); }
  });
}
