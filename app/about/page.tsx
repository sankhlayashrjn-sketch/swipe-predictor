import { readFileSync } from "fs";
import path from "path";

export default function About() {
  const research = readFileSync(path.join(process.cwd(), "data/genre_research.md"), "utf8");
  const lines = research.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.replace(/^- /, ""));
  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-display text-5xl font-extrabold tracking-tight">About</h1>
        <p className="text-white/65 mt-3 text-lg">Micro-drama creators only find out where viewers lost interest after they&apos;ve filmed and posted. Swipe Predictor tells you before you film, straight from the script.</p>
      </div>

      <section className="brut space-y-2" style={{ ["--shadow" as string]: "var(--yellow)" }}>
        <h2 className="font-display text-xl font-bold">Please keep in mind</h2>
        <ul className="text-sm text-white/75 space-y-1.5 list-disc pl-5">
          <li>Scores are predictions from your script, not real viewer data.</li>
          <li>Times are estimates. We guess how long each line takes to say, so we work in roughly 5-second chunks.</li>
          <li>Hindi and Hinglish scripts work, but people speak at different speeds, so timings may be a little off.</li>
          <li>Our real-show data shows where people <i>rewatched</i>, which is a good sign of interest but not a perfect one.</li>
        </ul>
      </section>

      <section className="brut space-y-2" style={{ ["--shadow" as string]: "var(--lime)" }}>
        <h2 className="font-display text-xl font-bold">Your privacy</h2>
        <ul className="text-sm text-white/75 space-y-1.5 list-disc pl-5">
          <li>We never save your script. We only keep your scores, locked so that only someone with the same script can open them. That&apos;s how running the same script again gives the same answer instantly.</li>
          <li>Your script is sent to an AI service (Google Gemini, or Groq as a backup) to be scored.</li>
          <li>We didn&apos;t collect any viewer names or comments for our real-show data.</li>
        </ul>
      </section>

      <section className="brut space-y-2" style={{ ["--shadow" as string]: "var(--pink)" }}>
        <h2 className="font-display text-xl font-bold">Why these genres</h2>
        <ul className="text-sm text-white/75 space-y-1.5 list-disc pl-5">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </section>
    </div>
  );
}
