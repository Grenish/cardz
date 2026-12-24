import { type NextRequest, NextResponse } from "next/server";
import { Refused, deleteCard, updateCard } from "@/lib/server/cards";
import { readBody } from "@/lib/server/body";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const body = await readBody(req);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  try {
    const r = await updateCard(id, body.data);
    return r.ok ? NextResponse.json({ id: r.id }) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    if (e instanceof Refused) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return (await deleteCard(id))
    ? new NextResponse(null, { status: 204 })
    : NextResponse.json({ error: "This card isn't yours to delete, or it's already gone." }, { status: 404 });
}
