// Smoke test: every page + API answers correctly. Usage: npx tsx scripts/smoke.ts [baseUrl]
import { STRONG_SAMPLE, WEAK_SAMPLE } from "../lib/samples";
const BASE = process.argv[2] ?? "http://localhost:3000";
let fails = 0;
const ok = (name: string, cond: boolean, info = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${info ? "  · " + info : ""}`); if (!cond) fails++; };
const post = (p: string, body: unknown) => fetch(BASE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

(async () => {
  for (const [p, must] of [["/", "Drop a script file"], ["/rules", "How we predict the swipe"], ["/library", "Real shows we learn from"], ["/scripts", "My scripts"], ["/research", "Where viewers drop off"]] as const) {
    const r = await fetch(BASE + p); const t = await r.text();
    ok(`GET ${p}`, r.status === 200 && t.includes(must), `${r.status}`);
  }
  ok("no API key in home HTML", !/AIza|gsk_|AQ\.Ab8/.test(await (await fetch(BASE + "/")).text()));

  ok("analyze rejects empty body", (await post("/api/analyze", {})).status === 400);
  ok("rewrite rejects bad body", (await post("/api/rewrite", { script: "x" })).status === 400);
  ok("extract rejects no file", (await fetch(BASE + "/api/extract", { method: "POST", body: new FormData() })).status === 400);

  const fd = new FormData(); fd.append("file", new Blob(["1\n00:00:01,000 --> 00:00:02,000\nMEERA: Who are you?\n"]), "ep.srt");
  const ex = await (await fetch(BASE + "/api/extract", { method: "POST", body: fd })).json();
  ok("extract reads .srt", ex.text === "MEERA: Who are you?", JSON.stringify(ex).slice(0, 80));

  let t = Date.now();
  const w = await (await post("/api/analyze", { script: WEAK_SAMPLE, genre: "Other" })).json();
  ok("analyze weak sample", typeof w.retentionScore === "number", `${w.retentionScore ?? w.error} · ${(Date.now() - t) / 1000}s · ${w.provider}`);
  t = Date.now();
  const s = await (await post("/api/analyze", { script: STRONG_SAMPLE, genre: "Underdog comeback / hidden identity" })).json();
  ok("analyze strong sample", typeof s.retentionScore === "number", `${s.retentionScore ?? s.error} · ${(Date.now() - t) / 1000}s`);
  ok("weak ≥ 15 points below strong", s.retentionScore - w.retentionScore >= 15, `${w.retentionScore} vs ${s.retentionScore}`);
  ok("every swipe zone quotes the script + has evidence", (w.dropoffs ?? []).every((d: { reason: string; evidence: string }) => /["“]/.test(d.reason) && d.evidence.length > 0));
  ok("every window has rules + a single watch score", (w.windows ?? []).every((x: { score: { overall: number; rules: unknown[] } }) => x.score.overall >= 0 && Array.isArray(x.score.rules)));
  const w2 = await (await post("/api/analyze", { script: WEAK_SAMPLE, genre: "Other" })).json();
  ok("same script twice → identical scores", JSON.stringify(w2.windows?.map((x: { score: { overall: number } }) => x.score.overall)) === JSON.stringify(w.windows?.map((x: { score: { overall: number } }) => x.score.overall)), `cached=${w2.cached}`);

  const zone = w.dropoffs?.[0];
  if (zone) {
    const idx = [...new Set(zone.windowIds.flatMap((id: number) => w.windows[id].beatIds).map((b: number) => w.beats[b].lineIndex))];
    t = Date.now();
    const rw = await (await post("/api/rewrite", { script: WEAK_SAMPLE, lineIdx: idx, problem: zone.reason })).json();
    ok("rewrite one swipe zone", Array.isArray(rw.newLines) && rw.newLines.length > 0, `${(Date.now() - t) / 1000}s · ${rw.newLines?.[0]?.slice(0, 60) ?? rw.error}`);
  }
  // Saved scripts: save → same-script flag → new version → list → delete (uses a throwaway owner id)
  const owner = "smoketest-" + Date.now();
  const sv = await (await post("/api/scripts", { owner, text: WEAK_SAMPLE, genre: "Other", score: 5, source: "new" })).json();
  ok("save a new script", sv.saved === true && !!sv.scriptId, JSON.stringify(sv).slice(0, 80));
  const dup = await (await post("/api/scripts", { owner, text: WEAK_SAMPLE.replace("Jaipur", "Udaipur"), genre: "Other", score: 6, source: "new" })).json();
  ok("same script is flagged", dup.similar?.[0]?.level === "same", JSON.stringify(dup.similar?.[0] ?? {}).slice(0, 90));
  const v2 = await (await post("/api/scripts", { owner, scriptId: sv.scriptId, text: WEAK_SAMPLE + "\n(She gasps.)", genre: "Other", score: 9, source: "edit" })).json();
  ok("edit saves version 2", v2.version === 2);
  const list = await (await fetch(`${BASE}/api/scripts?owner=${owner}`)).json();
  ok("My scripts lists both", list.scripts?.length === 2);
  for (const x of list.scripts ?? []) await fetch(`${BASE}/api/scripts/${x.id}?owner=${owner}`, { method: "DELETE" });
  ok("cleanup", ((await (await fetch(`${BASE}/api/scripts?owner=${owner}`)).json()).scripts ?? [1]).length === 0);

  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})();
