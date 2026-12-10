import MiniHeat from "@/components/MiniHeat";
import { GENRES, LIBRARY, VIDEOS, fmt } from "@/lib/library";
import { refreshLibrary } from "@/lib/youtube";


export default async function LibraryPage() {
  const { fresh, ok } = await refreshLibrary();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reference library</h1>
        <p className="text-sm text-white/60 mt-1">{VIDEOS.length} real micro-drama videos from verified studio channels, {GENRES.length} genres. Collected {LIBRARY.collectedOn}. {ok ? "Views refreshed from the YouTube Data API (cached 24 h)." : "Showing stored view counts (YouTube refresh not configured)."}</p>
        <p className="text-xs text-white/40 mt-1">{LIBRARY.note} Purple = Most Replayed intensity · grey = first/last 2 buckets (ignored) · yellow = likely navigation spike (ignored).</p>
      </div>
      {GENRES.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="font-semibold">{g}</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {VIDEOS.filter((v) => v.genre === g).map((v) => {
              const f = fresh[v.id];
              return (
                <a key={v.id} href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" className="card hover:bg-white/[0.06] block">
                  <div className="text-sm font-medium line-clamp-1">{f?.title ?? v.title}</div>
                  <div className="text-xs text-white/50 mb-2">{v.channel} · {(f?.viewCount ?? v.viewCount).toLocaleString("en-IN")} views · {fmt(f?.lengthSeconds || v.lengthSeconds)} · bucket {v.bucketSec}s</div>
                  <MiniHeat h={v.heatmap} />
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
