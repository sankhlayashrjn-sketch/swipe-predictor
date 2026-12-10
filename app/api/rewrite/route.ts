import { NextResponse } from "next/server";
import { z } from "zod";
import { withTimeout } from "@/lib/ai";
import { friendly } from "@/lib/errors";
import { rewriteLines } from "@/lib/rewrite";

export const maxDuration = 60;

const Body = z.object({
  script: z.string().min(10).max(20_000),
  lineIdx: z.array(z.number().int().min(0)).min(1).max(12),
  problem: z.string().max(600),
  tips: z.array(z.string().max(200)).max(8).default([]),
});

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const lines = p.data.script.split(/\r?\n/);
  const idx = [...new Set(p.data.lineIdx)].filter((i) => i < lines.length && lines[i].trim()).sort((a, b) => a - b);
  if (!idx.length) return NextResponse.json({ error: "Those lines are not in the script any more." }, { status: 400 });
  try {
    const r = await withTimeout(rewriteLines(lines, idx, p.data.problem, p.data.tips));
    return NextResponse.json({ ...r, lineIdx: idx });
  } catch (e) {
    console.error("[rewrite]", e);
    return NextResponse.json({ error: friendly(e) }, { status: 502 });
  }
}
