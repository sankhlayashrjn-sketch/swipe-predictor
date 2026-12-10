import "./_env";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { z } from "zod";
import { callJSON } from "../lib/ai";
import { safe } from "../lib/db";
import { quantileIdx, videoById } from "../lib/library";
import type { Pattern } from "../lib/types";
import { loadTranscripts, makeSplit, textIn } from "./_transcripts";

async function main() {
  const tr = loadTranscripts();
  console.log(`transcripts: ${tr.size}`);
  if (tr.size === 0) {
    console.log("No transcripts: keeping hand-written starter patterns in data/patterns.json (section 11b).");
    return;
  }
  const splitFile = "data/split.json";
  let split = existsSync(splitFile) ? JSON.parse(readFileSync(splitFile, "utf8")) : null;
  const ids = [...tr.keys()];
  if (!split?.train?.length || [...split.train, ...split.test].sort().join() !== ids.sort().join()) {
    split = { seed: "sha256(videoId) order", ...makeSplit(ids) };
    writeFileSync(splitFile, JSON.stringify(split, null, 2));
  }
  const train: string[] = split.train;
  const snippets: { videoId: string; genre: string; effect: "peak" | "dip"; atSec: number; snippet: string }[] = [];
  for (const id of train) {
    const v = videoById(id)!, h = v.heatmap, t = tr.get(id)!;
    for (const [effect, idx] of [["peak", quantileIdx(h, 0.15, "top")], ["dip", quantileIdx(h, 0.15, "bottom")]] as const) {
      for (const i of idx) {
        const s = h[Math.max(0, i - 1)].startSec, e = h[Math.min(h.length - 1, i + 1)].startSec + v.bucketSec;
        const snippet = textIn(t, s, e).slice(0, 400);
        if (snippet.trim()) snippets.push({ videoId: id, genre: v.genre, effect, atSec: +h[i].startSec.toFixed(1), snippet });
      }
    }
  }
  console.log(`snippets: ${snippets.length} from ${train.length} train videos`);
  const Schema = z.object({ patterns: z.array(z.object({
    id: z.string(), name: z.string(), description: z.string(), effect: z.enum(["peak", "dip"]), genres: z.array(z.string()),
    evidence: z.array(z.object({ videoId: z.string(), atSec: z.coerce.number(), snippet: z.string() })),
  })) });
  const { data, provider } = await callJSON(`Below are transcript snippets from real micro-drama videos at moments where viewers REWATCHED a lot (peak) or barely rewatched (dip), from YouTube's Most Replayed graph.
Write 8-12 GENERAL storytelling patterns that explain peaks vs dips (e.g. "reveal of hidden identity" → peak, "backstory exposition" → dip).
For each pattern cite evidence items copied EXACTLY from the list (videoId, atSec, and a short substring of the snippet).
Return JSON {"patterns":[{"id":"P1","name":"","description":"","effect":"peak|dip","genres":[],"evidence":[{"videoId":"","atSec":0,"snippet":""}]}]}

SNIPPETS:
${JSON.stringify(snippets)}`, Schema);

  // Validate in code: evidence must exist in the data; recompute seenIn.
  const patterns: Pattern[] = [];
  for (const p of data.patterns) {
    const ev = p.evidence.filter((e) => snippets.some((s) => s.videoId === e.videoId && Math.abs(s.atSec - e.atSec) < 0.6 && s.effect === p.effect &&
      s.snippet.toLowerCase().includes(e.snippet.toLowerCase().slice(0, 40))));
    const vids = new Set(ev.map((e) => e.videoId));
    const genres = [...new Set(ev.map((e) => videoById(e.videoId)!.genre))];
    const outOf = genres.length ? train.filter((id) => genres.includes(videoById(id)!.genre)).length : train.length;
    const item: Pattern = { id: `P${patterns.length + 1}`, name: p.name, description: p.description, effect: p.effect, genres, evidence: ev, seenIn: vids.size, outOf };
    if (vids.size >= 2) patterns.push(item);
    else if (tr.size < 6 && vids.size === 1) patterns.push({ ...item, label: "early signal" });
  }
  console.log(`kept ${patterns.length} of ${data.patterns.length} patterns (provider ${provider})`);
  writeFileSync("data/patterns.json", JSON.stringify({ status: "mined", note: `Mined from ${train.length} TRAIN videos' transcripts + Most Replayed heatmaps; evidence validated in code.`, patterns }, null, 2));
  await safe(async (sql) => { await sql`DELETE FROM patterns`; for (const p of patterns) await sql`INSERT INTO patterns (id, data) VALUES (${p.id}, ${JSON.stringify(p)}::jsonb)`; });
}
main().catch((e) => { console.error(e); process.exit(1); });
