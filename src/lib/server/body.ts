import "server-only";
import type { NextRequest } from "next/server";
import { publishSchema } from "./schema";

const MAX_BYTES = 4_000_000;

/** Same-origin check, size cap, then schema validation. */
export async function readBody(req: NextRequest) {
  const fail = (status: number, error: string) => ({ ok: false as const, status, error });
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && URL.canParse(origin) && new URL(origin).host !== host) return fail(403, "Cross-site request refused.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail(413, "This card is too heavy. Remove a picture and try again.");
  const text = await req.text();
  if (text.length > MAX_BYTES) return fail(413, "This card is too heavy. Remove a picture and try again.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail(400, "The card didn't arrive in one piece. Try again.");
  }
  const parsed = publishSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, issue.code === "custom" ? issue.message : `Something on the card isn't valid (${issue.path.join(".")}).`);
  }
  return { ok: true as const, data: parsed.data };
}
