import { type NextRequest, NextResponse } from "next/server";
import { Refused, createCard, listMine, listWall } from "@/lib/server/cards";
import { readBody } from "@/lib/server/body";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (q.has("mine")) return NextResponse.json({ cards: await listMine(), next: null });
  return NextResponse.json(await listWall(q.get("cursor")));
}

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  try {
    const r = await createCard(body.data);
    return r.ok ? NextResponse.json({ id: r.id }, { status: 201 }) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    if (e instanceof Refused) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
