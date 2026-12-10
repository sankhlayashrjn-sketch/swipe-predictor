// Deterministic rules engine: plain-code checks that run on every window, no AI.
// Each rule fires with the exact words that triggered it and a concrete fix tip.
// The rules score is blended with the AI score (see BLEND) so every number is partly explainable by code.
import type { Beat, Win } from "./types";
import { wordCount } from "./parser";

export type RuleHit = { id: string; name: string; effect: number; evidence: string; tip: string };
export type Rule = {
  id: string; name: string; kind: "penalty" | "boost"; effect: number; why: string; tip: string;
  check: (w: Win, ctx: { beats: Beat[]; isFirst: boolean; isLast: boolean }) => string | null;
};

export const BLEND = { ai: 0.75, rules: 0.25, base: 60 };

const SMALL_TALK = /\b(good morning|good evening|hello|hi there|how are you|thank you|thanks|nice weather|weather is|see you|sleep well|nice to meet)\b/i;
const lines = (w: Win, beats: Beat[]) => w.beatIds.map((i) => beats[i]).filter(Boolean);
const find = (w: Win, re: RegExp) => { const m = w.text.match(re); return m ? m[0] : null; };

export const RULES: Rule[] = [
  { id: "R1", name: "Weak cold open", kind: "penalty", effect: -25,
    why: "Micro-drama viewers decide in ~3 s. The first window has no conflict, shock or question.",
    tip: "Open mid-conflict: an accusation, a slap, a reveal or a direct question in the first line.",
    check: (w, c) => {
      if (!c.isFirst) return null;
      const strong = /(slap|scream|shout|crash|blood|gun|stole|steal|lie|liar|secret|divorce|pregnant|dead|kill|betray|cheat|!)/i.test(w.text);
      const question = /\?/.test(w.text);
      // a polite question ("Did you sleep well?") is not a hook
      return !strong && (!question || SMALL_TALK.test(w.text)) ? `opens with "${w.text.slice(0, 50)}"` : null;
    } },
  { id: "R2", name: "Exposition stall", kind: "penalty", effect: -20,
    why: "Long explanatory lines with no new conflict are where real heatmaps sag.",
    tip: "Cut the backstory, or reveal it through an argument or a discovered object.",
    check: (w) => w.features.isExposition ? `long explaining line, no hook words` : null },
  { id: "R3", name: "Dead air", kind: "penalty", effect: -15,
    why: "10+ seconds since the last conflict, question or reveal.",
    tip: "Drop a question, threat or reveal at least every ~10 seconds.",
    check: (w) => w.features.secsSinceHook >= 10 ? `${w.features.secsSinceHook}s since last hook` : null },
  { id: "R4", name: "Monologue", kind: "penalty", effect: -10,
    why: "One character talks for 18+ words without interruption.",
    tip: "Split it into back-and-forth, or have someone interrupt.",
    check: (w, c) => { const b = lines(w, c.beats).find((x) => x.kind === "dialogue" && wordCount(x.text) >= 18); return b ? `${b.speaker}: "${b.text.split(" ").slice(0, 8).join(" ")}…" (${wordCount(b.text)} words)` : null; } },
  { id: "R5", name: "Small talk", kind: "penalty", effect: -15,
    why: "Greetings and pleasantries carry no stakes.",
    tip: "Enter the scene late: skip hellos, start at the argument.",
    check: (w) => { const m = find(w, SMALL_TALK); return m ? `"${m}"` : null; } },
  { id: "R6", name: "Soft ending", kind: "penalty", effect: -20,
    why: "The episode ends resolved, so there is no reason to unlock the next one.",
    tip: "End on an interrupted line, a new threat, or an unanswered question.",
    check: (w, c) => c.isLast && !/(\?|!|—|\.\.\.|black screen|cut to black|freezes|pale|gasps)/i.test(w.text) ? `last lines: "${w.text.slice(-60)}"` : null },
  { id: "B1", name: "Reveal / secret", kind: "boost", effect: 15,
    why: "Reveals and status reversals are the core micro-drama payoff.",
    tip: "Keep it; consider holding the reveal one beat longer.",
    check: (w) => { const m = find(w, /\b(secret|truth|real (name|father|mother|heir|owner)|you knew|it was you|dna|contract|i know what you did|copy of every)\b/i); return m ? `"${m}"` : null; } },
  { id: "B2", name: "Physical conflict", kind: "boost", effect: 15,
    why: "A visible action (slap, grab, throw) stops the thumb.",
    tip: "Keep it short and show the reaction shot.",
    check: (w) => { const m = find(w, /\b(slap|slaps|grab|grabs|push|pushes|throws?|breaks? free|knees give way|falls)\b/i); return m ? `"${m}"` : null; } },
  { id: "B3", name: "Open question", kind: "boost", effect: 10,
    why: "A question on screen creates curiosity about the answer.",
    tip: "Delay the answer to the next window or episode.",
    check: (w) => { const m = w.text.match(/[^.!?()]{3,60}\?/); return m ? `"${m[0].trim()}"` : null; } },
  { id: "B4", name: "Threat / stakes", kind: "boost", effect: 10,
    why: "Explicit stakes (job, money, family, life) raise tension.",
    tip: "Make the stake concrete: a number, a name, a deadline.",
    check: (w) => { const m = find(w, /\b(lose your job|throw (her|him) out|crore|lakh|million|kill|dead|security|fired|police|bankrupt)\b/i); return m ? `"${m}"` : null; } },
];

export function evalRules(w: Win, beats: Beat[], isFirst: boolean, isLast: boolean) {
  const hits: RuleHit[] = [];
  for (const r of RULES) {
    const ev = r.check(w, { beats, isFirst, isLast });
    if (ev) hits.push({ id: r.id, name: r.name, effect: r.effect, evidence: ev, tip: r.tip });
  }
  const score = Math.max(0, Math.min(100, BLEND.base + hits.reduce((a, h) => a + h.effect, 0)));
  return { hits, score };
}

export const RULES_PUBLIC = RULES.map(({ id, name, kind, effect, why, tip }) => ({ id, name, kind, effect, why, tip }));
