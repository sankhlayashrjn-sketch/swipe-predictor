// Finds micro-drama videos that are split into episodes (chapters) or are single short episodes.
import "./_env";
import { writeFileSync } from "fs";
const KEY = process.env.YOUTUBE_API_KEY!;
const api = async (path: string) => { const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}&key=${KEY}`); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message); return j; };
const toSec = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
const iso = (d: string) => { const m = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return 0; return (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0); };
function chapters(desc: string) {
  const out: { at: number; label: string }[] = [];
  for (const line of desc.split(/\r?\n/)) {
    const m = line.match(/((?:\d{1,2}:)?\d{1,2}:\d{2})/);
    if (!m || line.length > 120) continue;
    out.push({ at: toSec(m[1]), label: line.replace(m[1], "").replace(/^[\s\-–—:|()]+|[\s\-–—:|()]+$/g, "") });
  }
  return out.length >= 3 && out[0].at === 0 && out.every((c, i) => i === 0 || c.at > out[i - 1].at) ? out : [];
}
const QUERIES = ["short drama full episodes EP1", "ReelShort EP1-10", "DramaBox full episodes", "micro drama episode 1", "billionaire short drama episode", "werewolf short drama EP1", "revenge short drama full episodes", "Hindi short drama episode 1", "family short drama episode", "cheating husband short drama"];
(async () => {
  const ids = new Set<string>();
  for (const q of QUERIES) for (const dur of ["short", "medium"]) {
    const j = await api(`search?part=snippet&type=video&maxResults=25&videoDuration=${dur}&q=${encodeURIComponent(q)}`);
    j.items.forEach((i: any) => ids.add(i.id.videoId));
  }
  const all = [...ids]; const rows: any[] = [];
  for (let i = 0; i < all.length; i += 50) {
    const j = await api(`videos?part=snippet,contentDetails,statistics&id=${all.slice(i, i + 50).join(",")}`);
    for (const it of j.items) {
      const len = iso(it.contentDetails.duration), ch = chapters(it.snippet.description);
      const epCh = ch.filter((c) => /\b(ep|episode)\s*\.?\s*\d+|第\d+集/i.test(c.label)).length;
      rows.push({ id: it.id, title: it.snippet.title, channel: it.snippet.channelTitle, len, views: +it.statistics.viewCount || 0, chapters: ch, epChapters: epCh });
    }
  }
  const split = rows.filter((r) => r.epChapters >= 3).sort((a, b) => b.views - a.views);
  const short = rows.filter((r) => r.len >= 60 && r.len <= 240 && /\b(ep|episode)\b/i.test(r.title)).sort((a, b) => b.views - a.views);
  console.log("searched", rows.length, "videos · with episode chapters:", split.length, "· single short episodes (1–4 min):", short.length);
  split.slice(0, 15).forEach((r) => console.log(" SPLIT", r.id, Math.round(r.len / 60) + "m", r.epChapters, "eps", (r.views / 1e6).toFixed(1) + "M", r.channel, "|", r.title.slice(0, 60)));
  short.slice(0, 15).forEach((r) => console.log(" SHORT", r.id, r.len + "s", (r.views / 1e6).toFixed(1) + "M", r.channel, "|", r.title.slice(0, 60)));
  writeFileSync("data/_research_candidates.json", JSON.stringify({ split, short }, null, 1));
})().catch((e) => console.error("FAIL", e.message));
