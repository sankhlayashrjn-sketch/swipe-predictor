// Smoke test: every page + API answers correctly. Usage: npx tsx scripts/smoke.ts [baseUrl]
import { STRONG_SAMPLE, WEAK_SAMPLE } from "../lib/samples";
const BASE = process.argv[2] ?? "http://localhost:3000";
let fails = 0;
const ok = (name: string, cond: boolean, info = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${info ? "  · " + info : ""}`); if (!cond) fails++; };
const post = (p: string, body: unknown) => fetch(BASE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

(async () => {
  for (const [p, must] of [["/", "Drop a script file"], ["/rules", "How it works"], ["/proof", "Does it actually work"], ["/library", "Real shows we learn from"], ["/about", "Your privacy"]] as const) {
    const r = await fetch(BASE + p); const t = await r.text();
    ok(`GET ${p}`, r.status === 200 && t.includes(must), `${r.status}`);
    ok(`banner on ${p}`, t.includes("Scores are predictions, not real audience data"));
  }
  ok("no API key in home HTML", !/AIza|gsk_|AQ\.Ab8/.test(await (await fetch(BASE + "/")).text()));

  ok("analyze rejects empty body", (await post("/api/analyze", {})).status === 400);
  ok("rewrite rejects bad body", (await post("/api/rewrite", { script: "x" })).status === 400);
  ok("extract rejects no file", (await fetch(BASE + "/api/extract", { method: "POST", body: new FormData() })).status === 400);

  const fd = new FormData(); fd.append("file", new Blob(["1\n00:00:01,000 --> 00:00:02,000\nMEERA: Who are you?\n"]), "ep.srt");
  const ex = await (await fetch(BASE + "/api/extract", { method: "POST", body: fd })).json();
  ok("extract reads .srt", ex.text === "MEERA: Who are you?", JSON.stringify(ex).slice(0, 80));

  let t = Date.now();
  const w = await (await post("/api/analyze", { script: WEAK_SAMPLE, genre: "Family drama" })).json();
  ok("analyze weak sample", typeof w.retentionScore === "number", `${w.retentionScore ?? w.error} · ${(Date.now() - t) / 1000}s · ${w.provider}`);
  t = Date.now();
  const s = await (await post("/api/analyze", { script: STRONG_SAMPLE, genre: "Underdog comeback / hidden identity" })).json();
  ok("analyze strong sample", typeof s.retentionScore === "number", `${s.retentionScore ?? s.error} · ${(Date.now() - t) / 1000}s`);
  ok("weak ≥ 15 points below strong", s.retentionScore - w.retentionScore >= 15, `${w.retentionScore} vs ${s.retentionScore}`);
  ok("every swipe zone quotes the script + has evidence", (w.dropoffs ?? []).every((d: { reason: string; evidence: string }) => /["“]/.test(d.reason) && d.evidence.length > 0));
  ok("every window has rules + a single watch score", (w.windows ?? []).every((x: { score: { overall: number; rules: unknown[] } }) => x.score.overall >= 0 && Array.isArray(x.score.rules)));
  const w2 = await (await post("/api/analyze", { script: WEAK_SAMPLE, genre: "Family drama" })).json();
  ok("same script twice → identical scores", JSON.stringify(w2.windows?.map((x: { score: { overall: number } }) => x.score.overall)) === JSON.stringify(w.windows?.map((x: { score: { overall: number } }) => x.score.overall)), `cached=${w2.cached}`);

  const zone = w.dropoffs?.[0];
  if (zone) {
    const idx = [...new Set(zone.windowIds.flatMap((id: number) => w.windows[id].beatIds).map((b: number) => w.beats[b].lineIndex))];
    t = Date.now();
    const rw = await (await post("/api/rewrite", { script: WEAK_SAMPLE, lineIdx: idx, problem: zone.reason })).json();
    ok("rewrite one swipe zone", Array.isArray(rw.newLines) && rw.newLines.length > 0, `${(Date.now() - t) / 1000}s · ${rw.newLines?.[0]?.slice(0, 60) ?? rw.error}`);
  }
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})();
