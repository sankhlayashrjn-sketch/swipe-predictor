import type { Beat, Win } from "./types";

const WPS = 2.5;
const DIALOGUE_RE = /^([A-Zऀ-ॿ][\wऀ-ॿ .'’-]{0,30}?)\s*(\([^)]*\))?\s*:\s*(.+)$/;
const ACTION_RE = /^[\[(](.*)[\])]\s*$/;
const HOOK_WORDS = /\b(secret|truth|lie|lied|liar|never|divorce|pregnant|kill|dead|die|slap|betray|cheat|who are you|revenge|fired|married|engaged|stop|wait|how dare|you knew|it was you|real (name|father|mother|heir)|billion|ceo|owner|dna|contract|blood)\b|!/i;

export const wordCount = (s: string) => s.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim().split(/\s+/).filter(Boolean).length;

export function detectLanguage(text: string): string {
  if (/[ऀ-ॿ]/.test(text)) return "Hindi (Devanagari)";
  const hinglish = (text.match(/\b(hai|nahi|kya|tum|mera|meri|tera|teri|kyun|accha|haan|bhai|yaar|matlab|kaise|mujhe|tumhe)\b/gi) || []).length;
  return hinglish >= 3 ? "Hinglish" : "English";
}

const SEPARATOR = /^[-=*_~#•·.\s]{3,}$/;
const LABEL = /^(#{1,6}\s|title\b|episode\b|ep\.?\s*\d|scene\s*\d|act\s*\d|part\s*\d|genre\b|logline\b|written by\b|draft\b|characters?\s*:|cast\s*:|(fade (in|out)|cut to|smash cut|dissolve to)\b)/i;

/** Titles, separators, headings and transitions: not part of what viewers see or hear. */
export function skippedLines(script: string): Set<number> {
  const lines = script.split(/\r?\n/).map((l) => l.trim());
  const firstDialogue = lines.findIndex((l) => DIALOGUE_RE.test(l) && !LABEL.test(l));
  const skip = new Set<number>();
  lines.forEach((l, i) => {
    if (!l) return;
    const short = l.split(/\s+/).length <= 8;
    if (SEPARATOR.test(l)) skip.add(i);
    else if (short && LABEL.test(l)) skip.add(i);
    // a short heading-like line before anyone speaks (e.g. "The Toast (Corporate / Psychological)") is a title
    else if (short && (firstDialogue === -1 || i < firstDialogue) && !ACTION_RE.test(l) && !/[.!?।"”]$/.test(l)) skip.add(i);
  });
  return skip;
}

/** Fraction of non-empty lines that look like `NAME: line` or `(action)` / `[action]`. */
export function formatQuality(script: string): number {
  const skip = skippedLines(script);
  const lines = script.split(/\r?\n/).map((l) => l.trim()).filter((l, i) => l && !skip.has(i));
  if (!lines.length) return 0;
  return lines.filter((l) => DIALOGUE_RE.test(l) || ACTION_RE.test(l)).length / lines.length;
}

export function parseBeats(script: string): Beat[] {
  const beats: Beat[] = [];
  let t = 0;
  const skip = skippedLines(script);
  script.split(/\r?\n/).forEach((raw, lineIndex) => {
    const line = raw.trim();
    if (!line || skip.has(lineIndex)) return;
    let dur: number, kind: Beat["kind"], text: string, speaker: string | undefined;
    const d = line.match(DIALOGUE_RE);
    const a = line.match(ACTION_RE);
    if (a) {
      kind = "action"; text = a[1].trim();
      dur = /\b(pause|silence|beat|long look|stares?|freezes?)\b/i.test(text) ? 3.5 : 2;
    } else if (d && !/^(INT|EXT)\b/.test(d[1])) {
      kind = "dialogue"; speaker = d[1].trim(); text = d[3].trim();
      dur = wordCount(text) / WPS + 0.3;
    } else {
      kind = "action"; text = line; dur = /^(INT|EXT)\b/i.test(line) ? 1 : 2; // scene headings / loose narration
    }
    beats.push({ id: beats.length, kind, speaker, text, lineIndex, start: +t.toFixed(2), end: +(t + dur).toFixed(2) });
    t += dur;
  });
  return beats;
}

/** Windows: 0–3 s (hook), then ~5 s windows. Beats are assigned to every window they overlap. */
export function buildWindows(beats: Beat[], edges?: number[]): Win[] {
  const total = beats.length ? beats[beats.length - 1].end : 0;
  if (!edges) {
    edges = [0, Math.min(3, total)];
    while (edges[edges.length - 1] < total - 0.01) {
      const next = edges[edges.length - 1] + 5;
      // fold a tiny tail (<2 s) into the previous window
      edges.push(total - next < 2 ? total : next);
    }
  }
  const wins: Win[] = [];
  let lastHook = 0;
  for (let i = 0; i < edges.length - 1; i++) {
    const s = edges[i], e = edges[i + 1];
    if (e - s <= 0.01) continue;
    const bs = beats.filter((b) => b.end > s + 0.01 && b.start < e - 0.01);
    const text = bs.map((b) => (b.kind === "dialogue" ? `${b.speaker}: ${b.text}` : `(${b.text})`)).join(" ");
    let words = 0, dlg = 0;
    for (const b of bs) {
      const ov = Math.min(b.end, e) - Math.max(b.start, s);
      const frac = ov / Math.max(0.01, b.end - b.start);
      if (b.kind === "dialogue") { words += wordCount(b.text) * frac; dlg += ov; }
    }
    const hasHook = HOOK_WORDS.test(text);
    if (hasHook) lastHook = e;
    const wps = words / (e - s);
    const longSentences = bs.some((b) => b.kind === "dialogue" && wordCount(b.text) >= 18);
    wins.push({
      id: wins.length, start: +s.toFixed(1), end: +e.toFixed(1), text, beatIds: bs.map((b) => b.id),
      features: {
        wordsPerSec: +wps.toFixed(2),
        secsSinceHook: hasHook ? 0 : +(e - lastHook).toFixed(1),
        isExposition: !hasHook && longSentences && dlg / (e - s) > 0.7,
        dialogueRatio: +(dlg / (e - s)).toFixed(2),
      },
    });
  }
  return wins;
}
