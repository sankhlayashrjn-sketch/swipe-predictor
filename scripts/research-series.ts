// For episode-split micro-dramas: pulls every episode of a series and its view count.
import "./_env";
import { readFileSync, writeFileSync } from "fs";
const KEY = process.env.YOUTUBE_API_KEY!;
const api = async (path: string) => { const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}&key=${KEY}`); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message); return j; };
const iso = (d: string) => { const m = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); if (!m) return 0; return (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0); };
const cand = JSON.parse(readFileSync("data/_research_candidates.json", "utf8"));
const SERIES = [
  { name: "Beta Bana Billionaire", seed: "bKpaGxYu2S4", match: /beta bana billionaire/i },
  { name: "Autoraja", seed: "aTKoL4qTKrM", match: /autoraja/i },
  { name: "Hurmat", seed: "mWL_bOrg1cI", match: /hurmat/i },
  { name: "Ghar Ki Bahu", seed: "pSDz4uHYUyk", match: /घर की बहू|ghar ki bahu/i },
  { name: "Happy Birthday", seed: "4a-TE2PdLv8", match: /happy birthday/i },
  { name: "Who Sent the Flowers?", seed: "nkYtnRXjj8k", match: /who sent the flowers/i },
  { name: "Base Wives", seed: "kUli7hxMCOE", match: /base wives/i },
];
const epNo = (t: string) => { const m = t.match(/\b(?:ep|episode)\.?\s*-?\s*0*(\d{1,3})\b/i) ?? t.match(/एपिसोड\s*(\d+)/); return m ? +m[1] : null; };
(async () => {
  const out: any[] = [];
  for (const s of SERIES) {
    const seed = (await api(`videos?part=snippet&id=${s.seed}`)).items[0];
    const ch = seed.snippet.channelId;
    const ids = new Set<string>();
    let page = "";
    for (let k = 0; k < 3; k++) {
      const j = await api(`search?part=snippet&type=video&maxResults=50&channelId=${ch}&q=${encodeURIComponent(s.name)}${page ? `&pageToken=${page}` : ""}`);
      j.items.filter((i: any) => s.match.test(i.snippet.title)).forEach((i: any) => ids.add(i.id.videoId));
      if (!j.nextPageToken) break; page = j.nextPageToken;
    }
    const list = [...ids]; const eps: any[] = [];
    for (let i = 0; i < list.length; i += 50) {
      const j = await api(`videos?part=snippet,contentDetails,statistics&id=${list.slice(i, i + 50).join(",")}`);
      for (const it of j.items) { const n = epNo(it.snippet.title); const len = iso(it.contentDetails.duration);
        if (n && len <= 300 && !/recap|trailer|promo|all episodes|full/i.test(it.snippet.title)) eps.push({ ep: n, id: it.id, title: it.snippet.title, len, views: +it.statistics.viewCount || 0, published: it.snippet.publishedAt.slice(0, 10) }); }
    }
    const byEp = new Map<number, any>(); for (const e of eps) if (!byEp.has(e.ep) || byEp.get(e.ep).views < e.views) byEp.set(e.ep, e);
    const sorted = [...byEp.values()].sort((a, b) => a.ep - b.ep);
    console.log(s.name.padEnd(22), seed.snippet.channelTitle.padEnd(28), sorted.length, "episodes:", sorted.slice(0, 12).map((e) => `E${e.ep}:${(e.views / 1e3).toFixed(0)}k`).join(" "));
    out.push({ series: s.name, channel: seed.snippet.channelTitle, channelId: ch, episodes: sorted });
  }
  writeFileSync("data/_research_series.json", JSON.stringify(out, null, 1));
  // the one episode-split compilation
  const sp = cand.split[0];
  console.log("split:", sp.id, sp.title, sp.chapters.map((c: any) => `${c.at}s ${c.label.slice(0, 20)}`).join(" | "));
})().catch((e) => console.error("FAIL", e.message));
