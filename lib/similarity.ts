// How alike two scripts are, 0–1. Word 3-grams (Jaccard) so reordered or lightly edited text still matches.
const words = (t: string) => t.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/^[^:\n]{1,30}:/gm, " ")
  .replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

function shingles(t: string, n = 3): Set<string> {
  const w = words(t);
  if (w.length < n) return new Set(w);
  const s = new Set<string>();
  for (let i = 0; i <= w.length - n; i++) s.add(w.slice(i, i + n).join(" "));
  return s;
}

export function similarity(a: string, b: string): number {
  const A = shingles(a), B = shingles(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export const SAME = 0.6;     // basically the same script
export const SIMILAR = 0.2;  // shares a real chunk of lines
export const level = (s: number): "same" | "similar" | null => (s >= SAME ? "same" : s >= SIMILAR ? "similar" : null);

export function titleOf(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const d = lines.find((l) => /^[^:()[\]]{1,30}:\s*\S/.test(l)) ?? lines[0] ?? "Untitled";
  const t = d.replace(/^[^:]{1,30}:\s*/, "").replace(/^[\[(]|[\])]$/g, "");
  return t.length > 60 ? t.slice(0, 57) + "…" : t;
}
