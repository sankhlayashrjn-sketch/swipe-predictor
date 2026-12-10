import { NextResponse } from "next/server";
import { z } from "zod";
import { analyze, rescore } from "@/lib/analyze";
import { withTimeout } from "@/lib/ai";
import { rewriteLines, splice } from "@/lib/rewrite";
import { friendly } from "@/lib/errors";

export const maxDuration = 120;

const Body = z.object({ script: z.string().min(10).max(20_000), genre: z.string().max(80) });

async function run(script: string, genre: string) {
  const before = await analyze(script, genre);
  // A messy script was tidied before scoring; rewrite the tidied lines the timeline points at.
  const base = before.tidied ?? script;
  const lines = base.split(/\r?\n/);
  const used = new Set<number>();
  const changes: { start: number; end: number; oldText: string; newText: string; reason: string }[] = [];
  const edits: { idx: number[]; repl: string[] }[] = [];

  for (const d of before.dropoffs) {
    const idx = [...new Set(d.windowIds.flatMap((id) => before.windows[id].beatIds).map((b) => before.beats[b].lineIndex))]
      .filter((i) => !used.has(i)).sort((a, b) => a - b);
    if (!idx.length) continue;
    idx.forEach((i) => used.add(i));
    const tips = [...new Set(d.windowIds.flatMap((id) => before.windows[id].score.rules?.filter((r) => r.effect < 0).map((r) => r.tip) ?? []))];
    const { oldText, newLines } = await rewriteLines(lines, idx, d.reason, tips);
    edits.push({ idx, repl: newLines });
    changes.push({ start: d.start, end: d.end, oldText, newText: newLines.join("\n"), reason: d.reason });
  }
  if (!edits.length) return { before, after: before, newScript: base, changes, improved: false };

  const out = splice(lines, edits);
  const newScript = out.join("\n");
  // Only the rewritten moments go back to the AI; the rest keep their scores.
  const after = await rescore(base, newScript, genre);
  return { before, after, newScript, changes, improved: after.retentionScore > before.retentionScore };
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    return NextResponse.json(await withTimeout(run(parsed.data.script, parsed.data.genre), 115_000));
  } catch (e) {
    console.error("[fix]", e);
    return NextResponse.json({ error: friendly(e) }, { status: 502 });
  }
}
