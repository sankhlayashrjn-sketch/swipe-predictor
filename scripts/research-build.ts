// Combines the YouTube API results into data/research.json for the Research tab.
// Run: npx tsx scripts/research-search.ts && npx tsx scripts/research-series.ts && npx tsx scripts/research-build.ts
import { existsSync, readFileSync, writeFileSync } from "fs";
const cand = JSON.parse(readFileSync("data/_research_candidates.json", "utf8"));
const series = JSON.parse(readFileSync("data/_research_series.json", "utf8"));
const chaptersRaw = JSON.parse(readFileSync("data/_chapters_raw.json", "utf8"));
const split = cand.split.map((v: any) => {
  const hmFile = `data/research_heatmaps/${v.id}.json`;
  const hm = existsSync(hmFile) ? JSON.parse(readFileSync(hmFile, "utf8")).heatmap ?? null : null;
  return { id: v.id, title: v.title, channel: v.channel, len: v.len, views: v.views,
    episodes: v.chapters.filter((c: any) => /\b(ep|episode)\b/i.test(c.label)).map((c: any, i: number, a: any[]) => ({ n: i + 1, at: c.at, end: a[i + 1]?.at ?? v.chapters.find((x: any) => x.at > c.at)?.at ?? v.len, label: c.label.replace(/^ep\s*\d+\s*[–-]\s*/i, "") })),
    heatmap: hm };
});
const out = {
  asOf: new Date().toLocaleDateString("en-CA"),
  libraryChecked: chaptersRaw.length,
  libraryWithEpisodes: chaptersRaw.filter((r: any) => r.chapters.length).length,
  split,
  series: series.filter((s: any) => s.episodes.length >= 3).map((s: any) => ({ ...s, episodes: s.episodes.map(({ ep, id, len, views }: any) => ({ ep, id, len, views })) })),
};
writeFileSync("data/research.json", JSON.stringify(out, null, 1));
console.log("series", out.series.length, "split", out.split.length, "episodes in split", out.split[0]?.episodes.length, "heatmap", !!out.split[0]?.heatmap);
