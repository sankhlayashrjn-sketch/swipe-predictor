import { NextResponse } from "next/server";
import { z } from "zod";
import { analyze } from "@/lib/analyze";
import { withTimeout } from "@/lib/ai";
import { friendly } from "@/lib/errors";

export const maxDuration = 300;

const Body = z.object({ script: z.string().min(10).max(20_000), genre: z.string().max(80) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please paste a script (10–20,000 characters) and pick a genre." }, { status: 400 });
  try {
    const result = await withTimeout(analyze(parsed.data.script, parsed.data.genre), 280_000);
    return NextResponse.json(result);
  } catch (e) {
    console.error("[analyze]", e);
    return NextResponse.json({ error: friendly(e) }, { status: 502 });
  }
}

