// Re-check cost: an edit to one moment should send only that moment back to the AI.
import "./_env";
import { analyze, rescore } from "../lib/analyze";
import { WEAK_SAMPLE } from "../lib/samples";
(async () => {
  const g = "Other";
  let t = Date.now();
  const a = await analyze(WEAK_SAMPLE, g);
  console.log("full check", ((Date.now() - t) / 1000).toFixed(1) + "s", a.windows.length, "moments, score", a.retentionScore);
  const edited = WEAK_SAMPLE.replace("Good morning, Rohan. Did you sleep well last night?", "Rohan, you lied to me. Where were you last night?");
  t = Date.now();
  const b = await rescore(WEAK_SAMPLE, edited, g);
  const re = b.windows.filter((w) => w.rescored);
  console.log("re-check  ", ((Date.now() - t) / 1000).toFixed(1) + "s", "re-checked", re.length, "of", b.windows.length, "→", re.map((w) => `${w.start}-${w.end}s: ${w.score.overall}`).join(", "), "· score", b.retentionScore);
  const unchanged = b.windows.filter((w) => !w.rescored).every((w) => a.windows.some((o) => o.text === w.text && o.score.overall === w.score.overall));
  console.log("untouched moments kept their scores:", unchanged);
  const mid = WEAK_SAMPLE.split("\n"); const k = Math.floor(mid.length / 2); mid.splice(k, 1, "MEERA: (whispering) I know you took the money.", "(Rohan freezes.)");
  t = Date.now();
  const c = await rescore(WEAK_SAMPLE, mid.join("\n"), g);
  console.log("middle edit", ((Date.now() - t) / 1000).toFixed(1) + "s", "re-checked", c.windows.filter((w) => w.rescored).length, "of", c.windows.length, "· provider:", c.provider);
})().catch((e) => console.error("FAIL", e));
