export type HeatPoint = { startSec: number; intensity: number; durSec?: number };
export type Video = {
  id: string; url: string; genre: string; title: string; channel: string;
  viewCount: number; lengthSeconds: number; bucketSec: number; publishDate?: string;
  heatmap: HeatPoint[];
  top3Peaks: { at: string; startSec: number; intensity: number }[];
  top3Dips: { at: string; startSec: number; intensity: number }[];
};
export type Pattern = {
  id: string; name: string; description: string; effect: "peak" | "dip";
  genres: string[]; evidence: { videoId: string; atSec: number; snippet: string }[];
  seenIn: number; outOf: number; label?: string;
};
export type Beat = {
  id: number; kind: "dialogue" | "action"; speaker?: string; text: string;
  lineIndex: number; start: number; end: number;
};
export type WindowFeatures = {
  wordsPerSec: number; secsSinceHook: number; isExposition: boolean; dialogueRatio: number;
};
export type Win = {
  id: number; start: number; end: number; text: string; beatIds: number[];
  features: WindowFeatures;
};
export type WindowScore = {
  hook: number; conflict: number; curiosity: number; emotion: number; pace: number;
  clarity: number; overall: number; reason: string; patternIds: string[]; noEvidence: boolean;
  aiOverall: number; rulesScore: number;
  rules: { id: string; name: string; effect: number; evidence: string; tip: string }[];
};
export type ScoredWindow = Win & { score: WindowScore; /** true when only this moment was re-scored after an edit */ rescored?: boolean };
export type RefLink = { videoId: string; title: string; atSec: number; url: string; note: string };
export type DropOff = {
  start: number; end: number; windowIds: number[]; minOverall: number; reason: string;
  evidence: string; patternNames: string[]; refs: RefLink[];
};
export type Analysis = {
  hash: string; genre: string; language: string; duration: number;
  windows: ScoredWindow[]; beats: Beat[];
  hookScore: number; cliffhangerScore: number; retentionScore: number;
  unlock: "Likely" | "Maybe" | "Unlikely"; dropoffs: DropOff[];
  provider: string; normalized: boolean; /** the tidied script the timeline was built from, when we had to tidy it */ tidied?: string; cached?: boolean; createdAt: string;
};
