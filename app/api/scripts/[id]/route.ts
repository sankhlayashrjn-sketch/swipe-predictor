import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteScript, getScript } from "@/lib/scripts";

const Owner = z.string().regex(/^[a-zA-Z0-9-]{8,64}$/);
const Id = z.string().uuid();

async function args(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const owner = Owner.safeParse(new URL(req.url).searchParams.get("owner"));
  const id = Id.safeParse((await ctx.params).id);
  return owner.success && id.success ? { owner: owner.data, id: id.data } : null;
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await args(req, ctx);
  if (!a) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const s = await getScript(a.owner, a.id).catch(() => null);
  return s ? NextResponse.json(s) : NextResponse.json({ error: "Script not found." }, { status: 404 });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await args(req, ctx);
  if (!a) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  return (await deleteScript(a.owner, a.id).catch(() => false)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Script not found." }, { status: 404 });
}
