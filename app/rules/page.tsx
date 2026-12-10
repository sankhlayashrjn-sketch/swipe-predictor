import { RULES_PUBLIC } from "@/lib/rules";

const STEPS = [
  { n: "1", t: "We time your script", d: "We work out roughly how long each line takes to say, so we know what happens when.", c: "var(--lime)" },
  { n: "2", t: "We check every few seconds", d: "Our own checks look for the things that make people stay or scroll away (listed below).", c: "var(--yellow)" },
  { n: "3", t: "AI reads it like a viewer", d: "An AI reads each moment and says how gripping it is, and why, quoting your lines.", c: "var(--pink)" },
  { n: "4", t: "You get one Watch score", d: "We combine both into one score out of 100 for every moment, and show where people will swipe away.", c: "var(--blue)" },
];

export default function HowItWorks() {
  const hurts = RULES_PUBLIC.filter((r) => r.kind === "penalty");
  const helps = RULES_PUBLIC.filter((r) => r.kind === "boost");
  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-display text-5xl font-extrabold tracking-tight">How we predict the swipe</h1>
        <p className="text-white/65 mt-3 max-w-2xl text-lg">Four steps, from your script to one clear score. The same script always gets the same result.</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map((s) => (
          <div key={s.n} className="brut" style={{ ["--shadow" as string]: s.c }}>
            <div className="font-display text-4xl font-extrabold text-white/25">{s.n}</div>
            <div className="font-display text-xl font-bold mt-1">{s.t}</div>
            <p className="text-sm text-white/65 mt-2 leading-relaxed">{s.d}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold">What makes people swipe away</h2>
          {hurts.map((r) => (
            <div key={r.id} className="rounded-2xl border-2 border-[#ff4d4d]/40 bg-[#ff4d4d]/5 p-4">
              <b className="font-display text-lg">{r.name}</b>
              <p className="text-sm text-white/70 mt-1">{r.why}</p>
              <p className="text-sm text-yellow mt-2">Try this: {r.tip}</p>
            </div>
          ))}
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold">What keeps people watching</h2>
          {helps.map((r) => (
            <div key={r.id} className="rounded-2xl border-2 border-lime/40 bg-lime/5 p-4">
              <b className="font-display text-lg">{r.name}</b>
              <p className="text-sm text-white/70 mt-1">{r.why}</p>
            </div>
          ))}
          <div className="brut mt-6 space-y-2" style={{ ["--shadow" as string]: "var(--yellow)" }}>
            <h3 className="font-display text-xl font-bold">What the four scores mean</h3>
            <ul className="text-sm text-white/75 space-y-1.5">
              <li><b>Watch score</b> — how much of the episode people are likely to watch.</li>
              <li><b>First 3 seconds</b> — will they stop scrolling?</li>
              <li><b>Ending</b> — will they want the next episode?</li>
              <li><b>Pay for next episode?</b> — our best guess, based on the ending and the Watch score.</li>
            </ul>
            <p className="text-xs text-white/45 pt-2">These are predictions from the script, not real viewer data.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
