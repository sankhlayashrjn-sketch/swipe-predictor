import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { z } from "zod";
import { callJSON } from "./ai";
import { safe } from "./db";
import { GENRES, VIDEOS, fmt, ytAt } from "./library";
import { buildWindows, detectLanguage, formatQuality, parseBeats } from "./parser";
import { PATTERNS, patternById } from "./patterns";
import { BLEND, evalRules } from "./rules";
import type { Analysis, Beat, DropOff, RefLink, ScoredWindow, Win } from "./types";

const VERSION = "v4";
const mem = new Map<string, Analysis>();

// Privacy: the DB never holds script text. Results (which quote the script in reasons) are
// AES-256-GCM encrypted with a key derived from the script itself, so only someone who
// already has the script can read the cached row.
const keyOf = (script: string, genre: string) => createHash("sha256").update(`key|${genre}|${script}`).digest();
function seal(obj: unknown, key: Buffer) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return { iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), ct: ct.toString("base64") };
}
function open(box: { iv: string; tag: string; ct: string }, key: Buffer) {
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(box.iv, "base64"));
  d.setAuthTag(Buffer.from(box.tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.ct, "base64")), d.final()]).toString("utf8"));
}

export const hashOf = (script: string, genre: string) =>
  createHash("sha256").update(`${VERSION}\n${genre}\n${script}`).digest("hex");

const n100 = z.coerce.number().transform((v) => Math.max(0, Math.min(100, Math.round(v))));
const ScoreSchema = z.object({
  windows: z.array(z.object({
    id: z.coerce.number(), hook: n100, conflict: n100, curiosity: n100, emotion: n100,
    pace: n100, clarity: n100, overall: n100, reason: z.string().min(3),
    patternIds: z.array(z.string()).default([]),
  })),
});

function scorePrompt(wins: Win[], genre: string, language: string) {
  const pats = PATTERNS.map((p) => `${p.id} (${p.effect}) ${p.name}: ${p.description}`).join("\n");
  const ws = wins.map((w) => ({ id: w.id, time: `${w.start}-${w.end}s`, text: w.text || "(no lines)", features: w.features }));
  return `You score a vertical micro-drama episode script, window by window, for how well each moment holds a viewer's attention (would they keep watching or swipe away).
Genre: ${genre}. Language: ${language}.

Score every window 0-100 on: hook (grabs attention right now), conflict (tension/opposition), curiosity (open question / want to know next), emotion (strong feeling), pace (things happen fast; no dead air), clarity (easy to follow), and overall (likelihood a viewer stays through this window).
Rubric anchors (use the full range, do NOT cluster everything at 60-80):
- 20 = dead air: greetings, logistics, backstory explanation, nothing at stake. Many viewers swipe here.
- 50 = something is happening but predictable or slow; mild interest.
- 90 = shocking line, slap, reveal, betrayal, direct threat, cliffhanger interruption; almost nobody swipes.
Window 0 is the first 3 seconds: score its hook strictly. The final window is the cliffhanger: reward open questions and interruptions, punish neat resolutions.
Use the features as hints: high secsSinceHook and isExposition=true usually mean lower overall.

"reason": one short sentence that QUOTES exact words from that window's text in double quotes, explaining the score.
"patternIds": ids from this list ONLY that clearly apply (may be empty):
${pats}

Windows:
${JSON.stringify(ws)}

Return JSON: {"windows":[{"id":0,"hook":0,"conflict":0,"curiosity":0,"emotion":0,"pace":0,"clarity":0,"overall":0,"reason":"...","patternIds":[]}]} with exactly one entry per window id (${wins.length} windows).`;
}

/** Guarantee the reason quotes words from the window. */
function groundReason(reason: string, text: string): string {
  const quotes = [...reason.matchAll(/["“]([^"”]{3,})["”]/g)].map((m) => m[1].toLowerCase().trim());
  const t = text.toLowerCase();
  if (quotes.some((q) => t.includes(q))) return reason;
  const words = text.replace(/^\(|\)$/g, "").split(/\s+/).slice(0, 8).join(" ");
  return words ? `${reason} — "${words}"` : reason;
}

export async function scoreWindows(wins: Win[], genre: string, language: string, beats: Beat[] = []) {
  let { data, provider } = await callJSON(scorePrompt(wins, genre, language), ScoreSchema);
  let byId = new Map(data.windows.map((w) => [w.id, w]));
  if (wins.some((w) => !byId.has(w.id))) {
    ({ data, provider } = await callJSON(scorePrompt(wins, genre, language) + "\nIMPORTANT: you skipped windows last time. Return ALL ids.", ScoreSchema));
    byId = new Map(data.windows.map((w) => [w.id, w]));
  }
  // Still missing after a retry: fill from nearest scored neighbours (marked in the reason) instead of failing.
  const missing = wins.filter((w) => !byId.has(w.id));
  if (missing.length > wins.length / 3) throw new Error("AI skipped some windows");
  for (const w of missing) {
    const prev = [...wins].reverse().find((x) => x.id < w.id && byId.has(x.id));
    const next = wins.find((x) => x.id > w.id && byId.has(x.id));
    const src = byId.get((prev ?? next)!.id)!;
    const other = next ? byId.get(next.id)! : src;
    const avg = (k: "hook" | "conflict" | "curiosity" | "emotion" | "pace" | "clarity" | "overall") => Math.round((src[k] + other[k]) / 2);
    byId.set(w.id, { id: w.id, hook: avg("hook"), conflict: avg("conflict"), curiosity: avg("curiosity"), emotion: avg("emotion"), pace: avg("pace"), clarity: avg("clarity"), overall: avg("overall"), reason: "Interpolated from neighbouring windows (the AI skipped this one)", patternIds: [] });
  }
  const valid = new Set(PATTERNS.map((p) => p.id));
  const scored: ScoredWindow[] = wins.map((w) => {
    const s = byId.get(w.id)!;
    const patternIds = s.patternIds.filter((id) => valid.has(id));
    const r = evalRules(w, beats, w.id === 0, w.id === wins.length - 1);
    const overall = Math.round(BLEND.ai * s.overall + BLEND.rules * r.score);
    return { ...w, score: { ...s, overall, aiOverall: s.overall, rulesScore: r.score, rules: r.hits, reason: groundReason(s.reason, w.text), patternIds, noEvidence: patternIds.length === 0 } };
  });
  return { scored, provider };
}

function refsFor(genre: string, around: number): RefLink[] {
  // Real dips from our library in the same genre (heatmap only — content not matched).
  const vids = VIDEOS.filter((v) => v.genre === genre).slice(0, 2);
  return vids.map((v) => {
    const d = v.top3Dips.find((x) => x.startSec > 2 * v.bucketSec) ?? v.top3Dips[0];
    return { videoId: v.id, title: v.title, atSec: d.startSec, url: ytAt(v.id, d.startSec), note: `real dip at ${d.at} (intensity ${d.intensity})` };
  }).filter(() => around >= 0);
}

export function derive(windows: ScoredWindow[], genre: string) {
  const dur = windows.length ? windows[windows.length - 1].end : 0;
  const ov = (w: ScoredWindow) => w.score.overall;
  const span = (w: ScoredWindow) => w.end - w.start;
  const weighted = (ws: { w: ScoredWindow; len: number }[]) => {
    const tot = ws.reduce((a, x) => a + x.len, 0);
    return tot ? Math.round(ws.reduce((a, x) => a + ov(x.w) * x.len, 0) / tot) : 0;
  };
  const hookScore = windows.length ? weighted(windows.filter((w) => w.start < 3).map((w) => ({ w, len: Math.min(w.end, 3) - w.start }))) : 0;
  const cliffhangerScore = weighted(windows.filter((w) => w.end > dur - 5).map((w) => ({ w, len: w.end - Math.max(w.start, dur - 5) })));

  // Drop-offs: overall < 50 or a fall of >= 20 vs previous window; merge neighbours; keep top 3.
  const flagged = windows.map((w, i) => ov(w) < 50 || (i > 0 && ov(windows[i - 1]) - ov(w) >= 20));
  const groups: ScoredWindow[][] = [];
  windows.forEach((w, i) => {
    if (!flagged[i]) return;
    const last = groups[groups.length - 1];
    // cap a drop-off at 3 windows (~15 s) so a weak episode yields pinpointed moments, not one giant span
    if (last && last[last.length - 1].id === w.id - 1 && last.length < 3) last.push(w); else groups.push([w]);
  });
  const severity = (g: ScoredWindow[]) => {
    const min = Math.min(...g.map(ov));
    const prev = windows[g[0].id - 1];
    return (100 - min) + (prev ? Math.max(0, ov(prev) - ov(g[0])) : 0) * 0.5;
  };
  const dropoffs: DropOff[] = groups.sort((a, b) => severity(b) - severity(a)).slice(0, 3)
    .sort((a, b) => a[0].start - b[0].start)
    .map((g) => {
      const worst = g.reduce((a, b) => (ov(b) < ov(a) ? b : a));
      const pids = [...new Set(g.flatMap((w) => w.score.patternIds))];
      const dipPats = pids.map(patternById).filter((p) => p && p.effect === "dip");
      const inLib = GENRES.includes(genre);
      let evidence = "No library evidence for this moment.";
      const p = dipPats[0];
      if (p) {
        evidence = p.seenIn > 0
          ? `Similar moments dipped in ${p.seenIn} of ${p.outOf} reference videos${inLib ? ` (${genre})` : ""} — pattern "${p.name}".`
          : `Pattern "${p.name}": ${p.label ?? "general best practice, not yet backed by our data"}.`;
      }
      return {
        start: g[0].start, end: g[g.length - 1].end, windowIds: g.map((w) => w.id), minOverall: ov(worst),
        reason: worst.score.reason, evidence, patternNames: dipPats.map((x) => x!.name),
        refs: inLib ? refsFor(genre, g[0].start) : [],
      };
    });

  const mean = weighted(windows.map((w) => ({ w, len: span(w) })));
  const retentionScore = Math.max(0, Math.min(100, mean - 5 * dropoffs.length));
  const unlock: Analysis["unlock"] =
    cliffhangerScore >= 70 && retentionScore >= 55 ? "Likely" :
    cliffhangerScore < 50 || retentionScore < 40 ? "Unlikely" : "Maybe";
  return { duration: +dur.toFixed(1), hookScore, cliffhangerScore, retentionScore, unlock, dropoffs };
}

const NormSchema = z.object({ script: z.string().min(5) });
async function normalise(script: string) {
  const { data } = await callJSON(
    `Rewrite this messy episode script into a clean screenplay format WITHOUT changing any words of dialogue or adding content.
Rules: one line per beat. Dialogue lines as "NAME: line". Actions/directions on their own line in parentheses, e.g. "(She slams the door.)". Keep the original order and language.
Return JSON {"script": "..."} with newline-separated lines.

SCRIPT:
${script}`, NormSchema);
  return data.script;
}

const inflight = new Map<string, Promise<Analysis>>();

/** Identical requests that arrive together share one AI call. */
export function analyze(script: string, genre: string, opts: { skipCache?: boolean } = {}): Promise<Analysis> {
  const key = hashOf(script, GENRES.includes(genre) ? genre : "Other");
  if (opts.skipCache) return analyzeOnce(script, genre, opts);
  const p = inflight.get(key) ?? analyzeOnce(script, genre, opts).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function analyzeOnce(script: string, genre: string, opts: { skipCache?: boolean } = {}): Promise<Analysis> {
  const g = GENRES.includes(genre) ? genre : "Other";
  const hash = hashOf(script, g);
  if (!opts.skipCache) {
    const hit = mem.get(hash) ?? (await safe(async (sql) => {
      const rows = (await sql`SELECT result FROM analyses WHERE hash = ${hash}`) as { result: { sealed: { iv: string; tag: string; ct: string } } }[];
      return rows[0]?.result?.sealed ? (open(rows[0].result.sealed, keyOf(script, g)) as Analysis) : null;
    }));
    if (hit) { mem.set(hash, hit); return { ...hit, cached: true }; }
  }
  let text = script, normalized = false;
  if (formatQuality(script) < 0.6) { text = await normalise(script); normalized = true; }
  const beats: Beat[] = parseBeats(text);
  if (beats.length < 2) throw new Error("Script is too short to analyse. Add a few dialogue lines like `NAME: line`.");
  const wins = buildWindows(beats);
  const language = detectLanguage(text);
  const { scored, provider } = await scoreWindows(wins, g, language, beats);
  const result: Analysis = {
    hash, genre: g, language, windows: scored, beats, provider, normalized,
    createdAt: new Date().toISOString(), ...derive(scored, g),
  };
  mem.set(hash, result);
  const stored = {
    retention: result.retentionScore, hook: result.hookScore, cliffhanger: result.cliffhangerScore, unlock: result.unlock,
    windows: result.windows.map((w) => ({ start: w.start, end: w.end, overall: w.score.overall })),
    sealed: seal(result, keyOf(script, g)),
  };
  await safe((sql) => sql`INSERT INTO analyses (hash, genre, result) VALUES (${hash}, ${g}, ${JSON.stringify(stored)}::jsonb) ON CONFLICT (hash) DO NOTHING`);
  return result;
}
