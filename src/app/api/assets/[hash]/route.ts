import { getAsset } from "@/lib/server/cards";

export async function GET(req: Request, { params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const asset = await getAsset(hash);
  if (!asset) return new Response("Not found", { status: 404 });
  const headers = new Headers({
    "content-type": asset.mime, "content-length": String(asset.bytes.length), etag: `"${hash}"`,
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  });
  if (!asset.searchable) headers.set("x-robots-tag", "noindex");
  if (req.headers.get("if-none-match") === headers.get("etag")) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(asset.bytes), { headers });
}
