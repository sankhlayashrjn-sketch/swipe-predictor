import "./_env";
import { analyze } from "../lib/analyze";
import { STRONG_SAMPLE, WEAK_SAMPLE } from "../lib/samples";
(async () => {
  const t = Date.now();
  const w = await analyze(WEAK_SAMPLE, "Family drama"); const s = await analyze(STRONG_SAMPLE, "Underdog comeback / hidden identity");
  for (const r of [w, s]) console.log(r.provider, "ret", r.retentionScore, "hook", r.hookScore, "cliff", r.cliffhangerScore, r.unlock, "drops", r.dropoffs.map((d) => `${d.start}-${d.end}:${d.minOverall}`).join(" "), "\n  ", r.dropoffs[0]?.reason);
  const again = await analyze(WEAK_SAMPLE, "Family drama");
  console.log("cached", again.cached, again.retentionScore === w.retentionScore, (Date.now() - t) / 1000, "s");
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
