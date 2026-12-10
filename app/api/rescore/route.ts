import { NextResponse } from "next/server";
import { z } from "zod";
import { rescore } from "@/lib/analyze";
import { friendly } from "@/lib/errors";

export const maxDuration = 300;
const Body = z.object({ oldScript: z.string().min(10).max(20_000), newScript: z.string().min(10).max(20_000), genre: z.string().max(80) });

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try { return NextResponse.json(await rescore(p.data.oldScript, p.data.newScript, p.data.genre)); }
  catch (e) { console.error("[rescore]", e); return NextResponse.json({ error: friendly(e) }, { status: 502 }); }
}
