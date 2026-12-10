import { NextResponse } from "next/server";
import { z } from "zod";
import { analyze } from "@/lib/analyze";
import { callJSON, withTimeout } from "@/lib/ai";
import { friendly } from "@/lib/errors";

export const maxDuration = 120;

const Body = z.object({ script: z.string().min(10).max(20_000), genre: z.string().max(80) });
const Rewrite = z.object({ lines: z.array(z.string().min(1)).min(1).max(12) });

async function run(script: string, genre: string) {
  const before = await analyze(script, genre);
  const lines = script.split(/\r?\n/);
  const used = new Set<number>();
  const changes: { start: number; end: number; oldText: string; newText: string; reason: string }[] = [];
  const edits: { idx: number[]; repl: string[] }[] = [];

  for (const d of before.dropoffs) {
    const idx = [...new Set(d.windowIds.flatMap((id) => before.windows[id].beatIds).map((b) => before.beats[b].lineIndex))]
      .filter((i) => !used.has(i)).sort((a, b) => a - b);
    if (!idx.length || before.normalized) continue;
    idx.forEach((i) => used.add(i));
    const oldLines = idx.map((i) => lines[i]);
    const ctxBefore = lines.slice(Math.max(0, idx[0] - 4), idx[0]).join("\n");
    const ctxAfter = lines.slice(idx[idx.length - 1] + 1, idx[idx.length - 1] + 4).join("\n");
    const { data } = await callJSON(
      `You are a micro-drama script doctor. Rewrite ONLY the weak lines below so viewers don't swipe away.
Problem found: ${d.reason}
Rules: keep the same plot, characters and names; similar length (${oldLines.length} lines, ±1); original dialogue only (never copy lines from real shows); no harmful stereotypes; no explicit content; no glorified violence. Add tension, a question, a reveal or a sharper line. Keep the format: "NAME: line" for dialogue and "(action)" for directions. Same language as the original.

Context before:
${ctxBefore || "(start of episode)"}

WEAK LINES TO REWRITE:
${oldLines.join("\n")}

Context after:
${ctxAfter || "(end of episode)"}

Return JSON {"lines": ["...", "..."]}.`, Rewrite);
    edits.push({ idx, repl: data.lines });
    changes.push({ start: d.start, end: d.end, oldText: oldLines.join("\n"), newText: data.lines.join("\n"), reason: d.reason });
  }
  if (!edits.length) return { before, after: before, newScript: script, changes, improved: false };

  // Splice from the bottom up so earlier indices stay valid.
  const out = [...lines];
  for (const e of [...edits].sort((a, b) => b.idx[0] - a.idx[0])) {
    const first = e.idx[0];
    for (const i of [...e.idx].sort((a, b) => b - a)) out.splice(i, 1);
    out.splice(first, 0, ...e.repl);
  }
  const newScript = out.join("\n");
  const after = await analyze(newScript, genre);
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
