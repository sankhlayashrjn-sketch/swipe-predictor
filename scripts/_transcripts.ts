import { createHash } from "crypto";
import { existsSync, readdirSync, readFileSync } from "fs";
import path from "path";
import { VIDEOS } from "../lib/library";

export type Transcript = { t: number; text: string }[];
export function loadTranscripts(): Map<string, Transcript> {
  const dir = path.join(process.cwd(), "data/transcripts");
  const out = new Map<string, Transcript>();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    try {
      const j = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
      const id = j.id ?? f.replace(/\.json$/, "");
      if (Array.isArray(j.transcript) && j.transcript.length && VIDEOS.some((v) => v.id === id)) out.set(id, j.transcript);
    } catch (e) { console.warn("skip", f, (e as Error).message); }
  }
  return out;
}
/** Fixed, reproducible ~70/30 split ordered by sha256(videoId). */
export function makeSplit(ids: string[]) {
  const sorted = [...ids].sort((a, b) => createHash("sha256").update(a).digest("hex").localeCompare(createHash("sha256").update(b).digest("hex")));
  const nTrain = Math.max(1, Math.round(sorted.length * 0.7));
  return { train: sorted.slice(0, nTrain), test: sorted.slice(nTrain) };
}
export const textIn = (tr: Transcript, s: number, e: number) => tr.filter((x) => x.t >= s && x.t < e).map((x) => x.text).join(" ");
