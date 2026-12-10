import { NextResponse } from "next/server";
import { z } from "zod";
import { listScripts, saveScript } from "@/lib/scripts";

const Owner = z.string().regex(/^[a-zA-Z0-9-]{8,64}$/);
const Body = z.object({
  owner: Owner, scriptId: z.string().uuid().nullable().optional(), text: z.string().min(10).max(20_000), genre: z.string().max(80),
  score: z.number().int().min(0).max(100).optional(), hook: z.number().int().min(0).max(100).optional(), ending: z.number().int().min(0).max(100).optional(),
  source: z.enum(["new", "edit", "rewrite", "auto-fix"]),
});

export async function GET(req: Request) {
  const owner = Owner.safeParse(new URL(req.url).searchParams.get("owner"));
  if (!owner.success) return NextResponse.json({ error: "Missing owner." }, { status: 400 });
  try {
    const rows = await listScripts(owner.data);
    return NextResponse.json({ enabled: rows !== null, scripts: rows ?? [] });
  } catch (e) { console.error("[scripts]", e); return NextResponse.json({ error: "Couldn't load your scripts." }, { status: 500 }); }
}

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try { return NextResponse.json(await saveScript(p.data)); }
  catch (e) { console.error("[scripts save]", e); return NextResponse.json({ saved: false, similar: [], error: "Couldn't save this script." }, { status: 500 }); }
}
