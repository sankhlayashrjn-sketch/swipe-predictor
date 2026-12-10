import MiniHeat from "@/components/MiniHeat";
import bt from "@/data/backtest.json";
import { VIDEOS, isNavigationSpike, videoById } from "@/lib/library";

type BT = {
  status: string; message?: string; generatedAt?: string; provider?: string;
  summary?: { caught: number; total: number; spearman: number; baselineCaught: number; baselineSpearman?: number; videos: number };
  videos: { id: string; caught: number; total: number; spearman: number; predicted: number[]; predictedDips: number[]; realDips: number[] }[];
};

export default function ProofPage() {
  const b = bt as unknown as BT;
  // Facts straight from the real heatmaps (no AI involved).
  const introHigh = VIDEOS.filter((v) => Math.max(v.heatmap[0].intensity, v.heatmap[1].intensity) >= 0.5).length;
  const navCount = VIDEOS.reduce((a, v) => a + v.heatmap.filter((_, i) => isNavigationSpike(v.heatmap, i)).length, 0);
  const navVideos = VIDEOS.filter((v) => v.heatmap.some((_, i) => isNavigationSpike(v.heatmap, i))).length;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Proof: does the scorer catch real dips?</h1>
        <p className="text-sm text-white/60 mt-1">Backtest on held-out TEST videos only (never used to mine patterns). Each video&apos;s real transcript becomes a script with real timestamps, goes through the same scorer, and is compared with YouTube&apos;s real Most Replayed heatmap. A real dip (bottom 20% of buckets, excluding first/last 2 and navigation spikes) is &quot;caught&quot; if a predicted drop-off is within ±1 bucket.</p>
      </div>

      {b.status !== "done" || !b.summary ? (
        <div className="card border-amber-500/30">
          <div className="text-lg font-semibold text-amber-200">Backtest pending: transcripts not loaded yet.</div>
          <p className="text-sm text-white/60 mt-1">The 28 reference videos have real heatmaps but no transcripts in this build. Add <code>data/transcripts/&lt;videoId&gt;.json</code> (from <code>tools/extract_video.js</code>), then run <code>npx tsx scripts/build-patterns.ts</code> and <code>npx tsx scripts/run-backtest.ts</code>. We show no accuracy number until it is measured.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card"><div className="text-xs text-white/50 uppercase">Real dips caught</div><div className="text-3xl font-semibold">{b.summary.caught} / {b.summary.total}</div><div className="text-xs text-white/50">{Math.round((100 * b.summary.caught) / Math.max(1, b.summary.total))}%</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">Naive baseline</div><div className="text-3xl font-semibold">{b.summary.baselineCaught} / {b.summary.total}</div><div className="text-xs text-white/50">3 evenly spaced dips per video</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">Spearman ρ</div><div className="text-3xl font-semibold">{b.summary.spearman.toFixed(2)}</div><div className="text-xs text-white/50">predicted overall vs real intensity (mean per video)</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">Test videos</div><div className="text-3xl font-semibold">{b.summary.videos}</div><div className="text-xs text-white/50">scorer {b.provider}</div></div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {b.videos.map((v) => {
              const meta = videoById(v.id);
              return meta && (
                <div key={v.id} className="card">
                  <div className="text-sm font-medium line-clamp-1">{meta.title}</div>
                  <div className="text-xs text-white/50 mb-2">{meta.genre} · caught {v.caught}/{v.total} · ρ {v.spearman.toFixed(2)}</div>
                  <MiniHeat h={meta.heatmap} pred={v.predicted} />
                  <div className="text-[10px] text-white/40 mt-1">bars = real Most Replayed · pink line = predicted overall</div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="card space-y-2">
        <h2 className="font-semibold">What the real heatmaps already tell us (no AI)</h2>
        <ul className="text-sm text-white/70 list-disc pl-5 space-y-1">
          <li>{introHigh} of {VIDEOS.length} videos have intensity ≥ 0.5 in the first two buckets — the autoplay/intro effect. That is why we ignore them when finding peaks and dips.</li>
          <li>{navCount} single-bucket spikes with near-zero neighbours across {navVideos} videos — likely viewers skipping to episode boundaries in compilations, so we flag them as navigation, not attention.</li>
          <li>Buckets are {Math.min(...VIDEOS.map((v) => v.bucketSec)).toFixed(1)}–{Math.max(...VIDEOS.map((v) => v.bucketSec)).toFixed(1)} s wide, so we predict in ~5-second windows and never claim exact seconds.</li>
        </ul>
      </div>
    </div>
  );
}
