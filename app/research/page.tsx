import R from "@/data/research.json";
import { fmt, ytAt } from "@/lib/library";

type Ep = { ep: number; id: string; len: number; views: number };
type Series = { series: string; channel: string; episodes: Ep[] };
type Split = { id: string; title: string; channel: string; len: number; views: number; episodes: { n: number; at: number; end: number; label: string }[]; heatmap: { startSec: number; durSec: number; intensity: number }[] | null };

const views = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const pct = (a: number, b: number) => Math.round((a / b) * 100);

export default function ResearchPage() {
  const series = R.series as Series[];
  const split = (R.split as Split[])[0];
  const keep = series.map((s) => pct(s.episodes[1].views, s.episodes[0].views));
  const halved = keep.filter((k) => k < 50).length;
  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-display text-5xl font-extrabold tracking-tight">Where viewers drop off, episode by episode</h1>
        <p className="text-white/65 mt-3 max-w-3xl text-lg">
          In {halved} of {series.length} micro-drama series we looked at, episode 2 got less than half the views of episode 1.
          The first episode&apos;s hook decides whether people come back.
        </p>
        <p className="text-xs text-white/40 mt-2">From the YouTube Data API, {R.asOf}. Separate from the Real shows library, which is unchanged.</p>
      </div>

      {split && (
        <section className="brut space-y-4" style={{ ["--shadow" as string]: "var(--lime)" }}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">One compilation, split into its {split.episodes.length} episodes</h2>
            <a href={`https://www.youtube.com/watch?v=${split.id}`} target="_blank" rel="noreferrer" className="text-xs underline text-white/60 hover:text-lime">{split.title.split("|")[0].trim()} · {split.channel} · {views(split.views)} views · {fmt(split.len)}</a>
          </div>
          <p className="text-sm text-white/65 max-w-3xl">Dotted lines mark where each episode starts, taken from the creator&apos;s own timestamps. Episodes run {Math.min(...split.episodes.map((e) => e.end - e.at))} to {Math.max(...split.episodes.map((e) => e.end - e.at))} seconds, the length of a real micro-drama episode. Click an episode to watch it.</p>
          <div className="scroll">
            <div className="relative flex h-40 min-w-[640px] rounded-xl border-2 border-white/15 bg-black/30 overflow-hidden">
              {split.heatmap && (
                <div className="absolute inset-0 flex items-end opacity-80" aria-hidden>
                  {split.heatmap.map((h, i) => <span key={i} className="block" style={{ flex: h.durSec, height: `${Math.max(4, h.intensity * 100)}%`, background: "var(--pink)" }} />)}
                </div>
              )}
              {split.episodes.map((e, i) => (
                <a key={e.n} href={ytAt(split.id, e.at)} target="_blank" rel="noreferrer"
                  className={`relative flex flex-col justify-between p-2 hover:bg-white/10 ${i ? "border-l-2 border-dashed border-lime/80" : ""} ${i % 2 ? "bg-white/[0.03]" : ""}`}
                  style={{ flex: e.end - e.at }} title={`Episode ${e.n}: ${e.label} (${fmt(e.at)}–${fmt(e.end)})`}>
                  <span className="font-display text-lg font-extrabold text-lime">EP {e.n}</span>
                  <span className="text-[11px] leading-tight text-white/75 line-clamp-3">{e.label}</span>
                  <span className="font-mono text-[11px] text-white/45">{e.end - e.at}s</span>
                </a>
              ))}
            </div>
          </div>
          {!split.heatmap && (
            <p className="text-xs text-white/45">The &ldquo;most replayed&rdquo; heatmap for this video isn&apos;t available through YouTube&apos;s API. To add it, open the video on YouTube, run <code>tools/extract_video.js</code> in the browser console, save the file as <code>data/research_heatmaps/{split.id}.json</code>, then run <code>npx tsx scripts/research-build.ts</code>.</p>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold">How many people watch each next episode</h2>
          <p className="text-sm text-white/65 mt-1 max-w-3xl">Each bar is one episode uploaded on its own, 1 to 5 minutes long. Its height is the episode&apos;s views compared with the series&apos; best episode. Click a bar to watch it.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {series.map((s, si) => {
            const max = Math.max(...s.episodes.map((e) => e.views));
            const k = keep[si];
            return (
              <div key={s.series} className="brut space-y-3" style={{ ["--shadow" as string]: k < 50 ? "var(--pink)" : "var(--lime)" }}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{s.series}</h3>
                  <span className="text-xs text-white/50">{s.channel} · {s.episodes.length} episodes</span>
                </div>
                <div className="text-sm"><b style={{ color: k < 50 ? "var(--pink)" : "var(--lime)" }}>{k}%</b> <span className="text-white/65">of episode 1&apos;s views reached episode 2</span></div>
                <div className="flex h-32 items-end">
                  {s.episodes.map((e, i) => (
                    <a key={e.id} href={`https://www.youtube.com/watch?v=${e.id}`} target="_blank" rel="noreferrer" title={`Episode ${e.ep}: ${e.views.toLocaleString("en-IN")} views · ${fmt(e.len)}`}
                      className={`group relative flex h-full flex-1 flex-col justify-end px-[2px] ${i ? "border-l border-dashed border-white/20" : ""}`}>
                      <span className="text-center font-mono text-[10px] text-white/60 mb-1">{views(e.views)}</span>
                      <span className="block rounded-t-md group-hover:brightness-125" style={{ height: `${Math.max(3, (e.views / max) * 72)}%`, background: i === 0 ? "var(--lime)" : "color-mix(in srgb, var(--lime) 45%, #2a2a33)" }} />
                    </a>
                  ))}
                </div>
                <div className="flex text-[10px] font-mono text-white/45">{s.episodes.map((e) => <span key={e.id} className="flex-1 text-center">E{e.ep}</span>)}</div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-white/45 max-w-3xl">Read with care: on YouTube each episode is recommended on its own, so a later episode can beat episode 1 (as in Beta Bana Billionaire), and views include people who skipped earlier episodes. It is a rough signal of drop-off across a series, not a measure of second-by-second swiping.</p>
      </section>

      <p className="text-xs text-white/40">None of the {R.libraryChecked} compilations in Real shows list episode timestamps, so they can&apos;t be split by episode and are left out here.</p>
    </div>
  );
}
