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

const SMALL_TALK = /\b(good morning|good evening|hello|hi there|how are you|thank you|thanks|nice weather|weather is|see you|sleep well|nice to meet|namaste|kaise ho|kya haal|shukriya|dhanyavaad|mausam|milte hain)\b|नमस्ते|कैसे हो|क्या हाल|धन्यवाद|शुक्रिया|मौसम|नींद|मिलते हैं/i;
const lines = (w: Win, beats: Beat[]) => w.beatIds.map((i) => beats[i]).filter(Boolean);
const find = (w: Win, re: RegExp) => { const m = w.text.match(re); return m ? m[0] : null; };

export const RULES: Rule[] = [
  { id: "R1", name: "Slow start", kind: "penalty", effect: -25,
    why: "People decide in the first few seconds whether to keep watching. This opening gives them nothing to react to.",
    tip: "Start in the middle of the drama: an accusation, a slap or a shocking line.",
    check: (w, c) => {
      if (!c.isFirst) return null;
      const strong = /(slap|scream|shout|crash|blood|gun|stole|steal|lie|liar|secret|divorce|pregnant|dead|kill|betray|cheat|churay|chori|jhooth|dhokha|raaz|maar|थप्पड़|चुरा|चोरी|झूठ|धोखा|राज़|मार|मौत|ख़ून|खून|तलाक|!)/i.test(w.text);
      const question = /\?/.test(w.text);
      // a polite question ("Did you sleep well?") is not a hook
      return !strong && (!question || SMALL_TALK.test(w.text)) ? `it opens with "${w.text.slice(0, 50)}"` : null;
    } },
  { id: "R2", name: "Too much explaining", kind: "penalty", effect: -20,
    why: "A character explains background instead of something happening. Viewers get bored.",
    tip: "Cut the backstory, or let it come out during an argument.",
    check: (w) => w.features.isExposition ? `a long line of explaining with nothing at stake` : null },
  { id: "R3", name: "Nothing happening", kind: "penalty", effect: -15,
    why: "It has been a while since anything surprising happened.",
    tip: "Add a surprise, a question or a threat every 10 seconds or so.",
    check: (w) => w.features.secsSinceHook >= 10 ? `${Math.round(w.features.secsSinceHook)} seconds since the last surprise` : null },
  { id: "R4", name: "Speech is too long", kind: "penalty", effect: -10,
    why: "One person talks for a long time without anyone reacting.",
    tip: "Break it up so someone answers back or cuts in.",
    check: (w, c) => { const b = lines(w, c.beats).find((x) => x.kind === "dialogue" && wordCount(x.text) >= 18); return b ? `${b.speaker}: "${b.text.split(" ").slice(0, 8).join(" ")}…" is ${wordCount(b.text)} words long` : null; } },
  { id: "R5", name: "Small talk", kind: "penalty", effect: -15,
    why: "Hellos and polite chat don't make anyone want to keep watching.",
    tip: "Skip the hellos and jump straight to the argument.",
    check: (w) => { const m = find(w, SMALL_TALK); return m ? `"${m}"` : null; } },
  { id: "R6", name: "Ending too neat", kind: "penalty", effect: -20,
    why: "Everything is wrapped up, so there's no reason to watch the next episode.",
    tip: "End on a shock or an unanswered question.",
    check: (w, c) => c.isLast && !/(\?|!|—|\.\.\.|black screen|cut to black|freezes|pale|gasps)/i.test(w.text) ? `it ends with "${w.text.slice(-60)}"` : null },
  { id: "B1", name: "A secret comes out", kind: "boost", effect: 15,
    why: "Secrets and big reveals are what keep people watching.",
    tip: "Keep it. Try holding the reveal a moment longer.",
    check: (w) => { const m = find(w, /\b(secret|truth|real (name|father|mother|heir|owner)|you knew|it was you|dna|contract|i know what you did|copy of every|raaz|sach|pehchana)\b|राज़|सच|पहचाना|असली/i); return m ? `"${m}"` : null; } },
  { id: "B2", name: "Something dramatic happens", kind: "boost", effect: 15,
    why: "A slap, a grab or a fall makes people stop scrolling.",
    tip: "Keep it quick and show everyone's reaction.",
    check: (w) => { const m = find(w, /\b(slap|slaps|grab|grabs|push|pushes|throws?|breaks? free|knees give way|falls)\b|थप्पड़|धक्का|गिर/i); return m ? `"${m}"` : null; } },
  { id: "B3", name: "A question hangs in the air", kind: "boost", effect: 10,
    why: "When a character asks something, viewers stay to hear the answer.",
    tip: "Don't answer it straight away.",
    check: (w) => { const qs = w.text.match(/[^.!?()।]{3,60}\?/g)?.filter((q) => !SMALL_TALK.test(q)); return qs?.length ? `"${qs[0].trim()}"` : null; } },
  { id: "B4", name: "Something to lose", kind: "boost", effect: 10,
    why: "When a job, money or family is at risk, viewers care what happens.",
    tip: "Make it specific: an amount, a name or a deadline.",
    check: (w) => { const m = find(w, /\b(lose your job|throw (her|him) out|crore|lakh|million|kill|dead|security|fired|police|bankrupt|naukri|bahar nikalo)\b|करोड़|लाख|नौकरी|पुलिस|बाहर निकालो|सिक्योरिटी/i); return m ? `"${m}"` : null; } },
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
