// Reads each reference video's description through the YouTube Data API and pulls out its chapter timestamps.
import "./_env";
import { readFileSync, writeFileSync } from "fs";
const KEY = process.env.YOUTUBE_API_KEY;
if (!KEY) throw new Error("YOUTUBE_API_KEY missing");
const lib = JSON.parse(readFileSync("data/reference_library.json", "utf8"));
const vids: { id: string; title: string; lengthSeconds: number }[] = lib.videos ?? lib;

const toSec = (t: string) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
export function chapters(desc: string) {
  const out: { at: number; label: string }[] = [];
  for (const line of desc.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:[-•▶️►]\s*)?\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:|]?\s*(.*)$/) ?? line.match(/^\s*(.{1,60}?)\s*[-–—:|]?\s*\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*$/);
    if (!m) continue;
    const [t, label] = /\d:\d{2}/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    out.push({ at: toSec(t), label: label.trim() });
  }
  // YouTube only treats it as chapters when it starts at 0:00 and has 3+ entries in order
  const ok = out.length >= 3 && out[0].at === 0 && out.every((c, i) => i === 0 || c.at > out[i - 1].at);
  return ok ? out : [];
}

(async () => {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${vids.map((v) => v.id).join(",")}&key=${KEY}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message ?? r.status);
  const byId = new Map(j.items.map((it: any) => [it.id, it]));
  const rows = vids.map((v) => {
    const it: any = byId.get(v.id);
    const ch = it ? chapters(it.snippet.description) : [];
    return { id: v.id, title: v.title, lengthSeconds: v.lengthSeconds, chapters: ch, found: !!it };
  });
  for (const x of rows) console.log(x.id, x.found ? "" : "NOT FOUND", String(x.chapters.length).padStart(2), "chapters", Math.round(x.lengthSeconds / 60) + "m", x.title.slice(0, 50), x.chapters.slice(0, 3).map((c) => `${c.at}s ${c.label.slice(0, 15)}`).join(" | "));
  writeFileSync("data/_chapters_raw.json", JSON.stringify(rows, null, 1));
})().catch((e) => console.error("FAIL", e.message));
