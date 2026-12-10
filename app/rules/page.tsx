import { BLEND, RULES_PUBLIC } from "@/lib/rules";

const STEPS = [
  { n: "01", t: "Parse", d: "Plain code splits the script into beats. Dialogue = words ÷ 2.5 s + 0.3 s; action = 2 s (3.5 s for a pause/silence).", c: "var(--lime)" },
  { n: "02", t: "Window", d: "Beats are grouped into a 0–3 s hook window, then ~5 s windows, with features: words/sec, seconds since last hook, exposition, dialogue ratio.", c: "var(--yellow)" },
  { n: "03", t: "Rules", d: "10 deterministic rules run on every window. Each fires with the exact words that triggered it and a fix tip.", c: "var(--pink)" },
  { n: "04", t: "AI judge", d: "One AI call (temperature 0) scores hook, conflict, curiosity, emotion, pace, clarity, overall with fixed rubric anchors, quoting the script.", c: "var(--blue)" },
  { n: "05", t: "Blend + derive", d: `Final = ${BLEND.ai * 100}% AI + ${BLEND.rules * 100}% rules. Code then derives Hook, Cliffhanger, Retention, swipe zones and Unlock.`, c: "var(--lime)" },
];

export default function RulesPage() {
  return (
    <div className="space-y-10">
      <div>
        <span className="sticker bg-lime -rotate-2">open box</span>
        <h1 className="font-display text-5xl font-extrabold tracking-tight mt-3">The rules engine</h1>
        <p className="text-white/65 mt-2 max-w-2xl">Every score is part code, part AI, so a human can audit it. These rules are plain TypeScript in <code className="text-lime">lib/rules.ts</code>; they run without any AI call and never change between runs.</p>
      </div>

      <div className="grid md:grid-cols-5 gap-3">
        {STEPS.map((s) => (
          <div key={s.n} className="brut" style={{ ["--shadow" as string]: s.c }}>
            <div className="font-mono text-xs text-white/40">{s.n}</div>
            <div className="font-display text-xl font-bold">{s.t}</div>
            <p className="text-xs text-white/60 mt-1 leading-relaxed">{s.d}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">Window rules <span className="text-white/40 text-base font-normal">(start at {BLEND.base}, add each fired effect, clamp 0–100)</span></h2>
        <div className="grid md:grid-cols-2 gap-3">
          {RULES_PUBLIC.map((r) => (
            <div key={r.id} className={`rounded-2xl border-2 p-4 ${r.kind === "penalty" ? "border-[#ff4d4d]/50 bg-[#ff4d4d]/5" : "border-lime/40 bg-lime/5"}`}>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-white/50">{r.id}</span>
                <b className="font-display text-lg">{r.name}</b>
                <span className={`ml-auto sticker ${r.kind === "penalty" ? "bg-[#ff4d4d]" : "bg-lime"}`}>{r.effect > 0 ? "+" : ""}{r.effect}</span>
              </div>
              <p className="text-sm text-white/70 mt-1">{r.why}</p>
              <p className="text-xs text-yellow mt-2">fix: {r.tip}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="brut space-y-2" style={{ ["--shadow" as string]: "var(--yellow)" }}>
        <h2 className="font-display text-2xl font-bold">Episode-level rules</h2>
        <ul className="text-sm text-white/75 space-y-1.5 list-disc pl-5">
          <li><b>Hook Score</b> = final score of 0–3 s.</li>
          <li><b>Cliffhanger Score</b> = time-weighted final score of the last 5 s.</li>
          <li><b>Swipe zone</b> = a window with final &lt; 50, or a fall of ≥ 20 vs the previous window. Neighbours merge (max 3 windows ≈ 15 s); the 3 most severe are kept.</li>
          <li><b>Retention Score</b> = time-weighted mean of final scores − 5 per swipe zone.</li>
          <li><b>Unlock</b> (heuristic) = Likely if Cliffhanger ≥ 70 and Retention ≥ 55 · Unlikely if Cliffhanger &lt; 50 or Retention &lt; 40 · otherwise Maybe.</li>
          <li><b>Evidence</b> = only pattern IDs from our pattern list are kept; a swipe zone without one says &quot;no library evidence&quot;.</li>
          <li><b>Cache</b> = SHA-256(script + genre) → same script, same result.</li>
        </ul>
      </section>
    </div>
  );
}
