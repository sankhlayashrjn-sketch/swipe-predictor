import MiniHeat from "@/components/MiniHeat";
import { GENRES, VIDEOS, fmt } from "@/lib/library";
import { refreshLibrary } from "@/lib/youtube";


export default async function LibraryPage() {
  const { fresh, ok } = await refreshLibrary();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-5xl font-extrabold tracking-tight">Real shows we learn from</h1>
        <p className="text-white/65 mt-3 max-w-2xl text-lg">{VIDEOS.length} popular micro-dramas from big studio channels on YouTube, across {GENRES.length} genres. Each bar chart shows which parts real viewers rewatched the most.</p>
        <p className="text-xs text-white/40 mt-2">Purple = how much people rewatched · grey = start and end (we skip these) · yellow = people skipping ahead (we skip these too).{ok ? " View counts update daily." : ""}</p>
      </div>
      {GENRES.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className="font-display text-xl font-bold">{g}</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {VIDEOS.filter((v) => v.genre === g).map((v) => {
              const f = fresh[v.id];
              return (
                <a key={v.id} href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" className="brut brut-hover block">
                  <div className="text-sm font-medium line-clamp-1">{f?.title ?? v.title}</div>
                  <div className="text-xs text-white/50 mb-2">{v.channel} · {(f?.viewCount ?? v.viewCount).toLocaleString("en-IN")} views · {fmt(f?.lengthSeconds || v.lengthSeconds)}</div>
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
