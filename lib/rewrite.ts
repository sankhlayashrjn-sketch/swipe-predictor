import { z } from "zod";
import { callJSON } from "./ai";

const Rewrite = z.object({ lines: z.array(z.string().min(1)).min(1).max(12) });

/** One AI call: rewrite only the given script lines. */
export async function rewriteLines(lines: string[], idx: number[], problem: string, tips: string[] = []) {
  const oldLines = idx.map((i) => lines[i]);
  const ctxBefore = lines.slice(Math.max(0, idx[0] - 4), idx[0]).join("\n");
  const ctxAfter = lines.slice(idx[idx.length - 1] + 1, idx[idx.length - 1] + 4).join("\n");
  const { data } = await callJSON(
    `You are a micro-drama script doctor. Rewrite ONLY the weak lines below so viewers don't swipe away.
Problem found: ${problem}
${tips.length ? "Rules engine tips: " + tips.join(" | ") : ""}
Rules: keep the same plot, characters and names; similar length (${oldLines.length} lines, ±1); original dialogue only (never copy lines from real shows); no harmful stereotypes; no explicit content; no glorified violence. Add tension, a question, a reveal or a sharper line. Keep the format: "NAME: line" for dialogue and "(action)" for directions. Same language as the original.

Context before:
${ctxBefore || "(start of episode)"}

WEAK LINES TO REWRITE:
${oldLines.join("\n")}

Context after:
${ctxAfter || "(end of episode)"}

Return JSON {"lines": ["...", "..."]}.`, Rewrite);
  return { oldText: oldLines.join("\n"), newLines: data.lines };
}

/** Replace the lines at idx (any order) with repl, inserted at the first index. */
export function splice(lines: string[], edits: { idx: number[]; repl: string[] }[]) {
  const out = [...lines];
  for (const e of [...edits].sort((a, b) => Math.min(...b.idx) - Math.min(...a.idx))) {
    const first = Math.min(...e.idx);
    for (const i of [...e.idx].sort((a, b) => b - a)) out.splice(i, 1);
    out.splice(first, 0, ...e.repl);
  }
  return out;
}
