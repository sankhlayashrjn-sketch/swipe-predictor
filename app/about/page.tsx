import { readFileSync } from "fs";
import path from "path";
import { LIBRARY } from "@/lib/library";
import { PATTERN_FILE } from "@/lib/patterns";

export default function About() {
  const research = readFileSync(path.join(process.cwd(), "data/genre_research.md"), "utf8");
  const lines = research.split("\n").filter((l) => l.startsWith("- ") || l.startsWith("Library genres"));
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-semibold">About Swipe Predictor</h1>
      <div className="card border-amber-500/30 text-amber-100 text-sm">Scores are predictions, not real audience data for this script.</div>
      <section className="card space-y-2 text-sm text-white/75">
        <h2 className="font-semibold text-white">Data sources and their limits</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>{LIBRARY.name}: {LIBRARY.videos.length} videos from verified YouTube micro-drama studios (ReelShort, DramaWave, DramatizeMe, iDrama), {LIBRARY.genres.length} genres × 4. Source: {LIBRARY.source}.</li>
          <li>&quot;Most Replayed&quot; shows where viewers <b>rewatch</b>, normalised 0–1 per video. It is an attention proxy, not a true retention curve.</li>
          <li>The first 1–2 buckets are almost always high (autoplay/intro), so we ignore them when finding peaks and dips.</li>
          <li>In multi-episode compilations, sharp single-bucket spikes with near-zero neighbours are usually viewers skipping to episode boundaries; we flag them as &quot;likely navigation&quot;.</li>
          <li>Buckets are 4–17 s wide, so predictions are in ~5-second windows, never exact seconds.</li>
          <li>Patterns: {PATTERN_FILE.note}</li>
          <li>Script timing is estimated at 2.5 words/second + 0.3 s per line; actions 2 s (3.5 s for pauses). Hindi/Hinglish speaking rates may differ.</li>
        </ul>
      </section>
      <section className="card space-y-2 text-sm text-white/75">
        <h2 className="font-semibold text-white">Why these genres</h2>
        <ul className="list-disc pl-5 space-y-1">{lines.map((l, i) => <li key={i}>{l.replace(/^- /, "")}</li>)}</ul>
      </section>
      <section className="card space-y-2 text-sm text-white/75">
        <h2 className="font-semibold text-white">How a score is made</h2>
        <ol className="list-decimal pl-5 space-y-1">
          <li>Plain code splits the script into beats, estimates timing and groups it into a 0–3 s hook window plus ~5 s windows, with features (words/sec, seconds since last conflict, exposition).</li>
          <li>One AI call (Gemini, temperature 0; Groq fallback) scores every window on hook, conflict, curiosity, emotion, pace, clarity and overall using fixed rubric anchors, and must quote the script in its reason.</li>
          <li>Plain code derives Hook, Cliffhanger, Retention, drop-offs and the Unlock heuristic, and attaches pattern evidence only from our pattern list.</li>
        </ol>
      </section>
      <section className="card space-y-2 text-sm text-white/75">
        <h2 className="font-semibold text-white">Privacy</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Scripts are not stored. The database keeps a SHA-256 hash, the genre, the scores and timings, and an encrypted copy of the result that can only be opened with the original script (so re-runs are instant and identical).</li>
          <li>Scripts are sent to the AI provider (Google Gemini, or Groq as fallback) for scoring.</li>
          <li>No commenter names or other viewer personal data were collected for the library.</li>
        </ul>
      </section>
    </div>
  );
}
