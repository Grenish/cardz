import { getAsset } from "@/lib/server/cards";

export async function GET(_req: Request, { params }: { params: Promise<{ hash: string }> }) {
  const asset = await getAsset((await params).hash);
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.bytes), {
    headers: {
      "content-type": asset.mime,
      // Addressed by content hash, so it can never change.
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
}
