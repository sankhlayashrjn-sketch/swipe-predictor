import "./_env";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { derive, scoreWindows } from "../lib/analyze";
import { buildWindows } from "../lib/parser";
import { quantileIdx, videoById } from "../lib/library";
import type { Beat } from "../lib/types";
import { loadTranscripts } from "./_transcripts";

const rank = (a: number[]) => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = Array(a.length); let i = 0;
  while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1; } return r as number[]; };
const spearman = (a: number[], b: number[]) => { const ra = rank(a), rb = rank(b), n = a.length, ma = ra.reduce((x, y) => x + y, 0) / n, mb = rb.reduce((x, y) => x + y, 0) / n;
  let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; } return da && db ? num / Math.sqrt(da * db) : 0; };

async function main() {
  const tr = loadTranscripts();
  const split = existsSync("data/split.json") ? JSON.parse(readFileSync("data/split.json", "utf8")) : { test: [] };
  const test: string[] = (split.test ?? []).filter((id: string) => tr.has(id));
  if (!test.length) {
    writeFileSync("data/backtest.json", JSON.stringify({ status: "pending", message: "Backtest pending: transcripts not loaded yet.", videos: [] }, null, 2));
    console.log("No TEST videos with transcripts → backtest pending."); return;
  }
  type Row = { id: string; caught: number; total: number; baselineCaught: number; spearman: number; predicted: number[]; predictedDips: number[]; realDips: number[] };
  const out: Row[] = []; let provider = "";
  for (const id of test) {
    const v = videoById(id)!, h = v.heatmap, t = tr.get(id)!;
    // Script from the real transcript, using REAL timestamps (no estimated timing).
    const beats: Beat[] = t.map((x, i) => ({ id: i, kind: "dialogue", speaker: "LINE", text: x.text, lineIndex: i, start: x.t, end: t[i + 1]?.t ?? Math.min(v.lengthSeconds, x.t + 4) }));
    const edges = [...h.map((p) => p.startSec), v.lengthSeconds];
    const wins = buildWindows(beats, edges);
    const { scored, provider: p } = await scoreWindows(wins, v.genre, "English", beats); provider = p;
    const { dropoffs } = derive(scored, v.genre);
    const predicted = scored.map((w) => w.score.overall);
    const predictedDips = [...new Set(dropoffs.flatMap((d) => d.windowIds))];
    const realDips = quantileIdx(h, 0.2, "bottom");
    const near = (set: number[], i: number) => set.some((j) => Math.abs(i - j) <= 1);
    const caught = realDips.filter((i) => near(predictedDips, i)).length;
    const baseline = [25, 50, 75];
    const baselineCaught = realDips.filter((i) => near(baseline, i)).length;
    const elig = h.map((_, i) => i).filter((i) => i >= 2 && i < h.length - 2);
    const rho = spearman(elig.map((i) => predicted[i]), elig.map((i) => h[i].intensity));
    out.push({ id, caught, total: realDips.length, baselineCaught, spearman: rho, predicted, predictedDips, realDips });
    console.log(id, `caught ${caught}/${realDips.length}, baseline ${baselineCaught}, rho ${rho.toFixed(2)}`);
  }
  const sum = (k: "caught" | "total" | "baselineCaught") => out.reduce((a, x) => a + x[k], 0);
  const res = { status: "done", generatedAt: new Date().toISOString(), provider,
    summary: { caught: sum("caught"), total: sum("total"), baselineCaught: sum("baselineCaught"), spearman: out.reduce((a, x) => a + x.spearman, 0) / out.length, videos: out.length },
    videos: out };
  writeFileSync("data/backtest.json", JSON.stringify(res, null, 2));
  const { safe } = await import("../lib/db");
  await safe((sql) => sql`INSERT INTO backtest (id, data) VALUES ('latest', ${JSON.stringify(res)}::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`);
}
main().catch((e) => { console.error(e); process.exit(1); });
