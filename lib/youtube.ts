import { cacheLife } from "next/cache";
import { VIDEOS } from "./library";

export type Fresh = Record<string, { title: string; viewCount: number; lengthSeconds: number }>;

const isoDur = (s: string) => { const m = s.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + +(m[3] ?? 0) : 0; };

/** videos.list (part=snippet,statistics,contentDetails), batched ≤50 IDs = 1 quota unit; cached 24 h by Next fetch cache. */
export async function refreshLibrary(): Promise<{ fresh: Fresh; ok: boolean }> {
  "use cache";
  cacheLife("days");
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { fresh: {}, ok: false };
  const fresh: Fresh = {};
  try {
    const ids = VIDEOS.map((v) => v.id);
    for (let i = 0; i < ids.length; i += 50) {
      const u = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.slice(i, i + 50).join(",")}&key=${key}`;
      const r = await fetch(u);
      if (!r.ok) return { fresh, ok: false };
      const j = await r.json();
      for (const it of j.items ?? []) fresh[it.id] = { title: it.snippet.title, viewCount: +it.statistics.viewCount, lengthSeconds: isoDur(it.contentDetails.duration) };
    }
    return { fresh, ok: true };
  } catch { return { fresh, ok: false }; }
}
