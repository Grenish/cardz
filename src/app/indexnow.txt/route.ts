import { connection } from "next/server";
import { indexNowKey } from "@/lib/server/indexnow";

export async function GET() {
  await connection();
  const key = indexNowKey();
  return new Response(key, { status: key ? 200 : 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
