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
        <h1 className="font-display text-5xl font-extrabold tracking-tight">Does it actually work?</h1>
        <p className="text-white/65 mt-3 max-w-2xl text-lg">We test it on real shows: we run their scripts through Swipe Predictor and check whether it spots the moments where real viewers lost interest. We only test on shows it has never seen before.</p>
      </div>

      {b.status !== "done" || !b.summary ? (
        <div className="brut" style={{ ["--shadow" as string]: "var(--yellow)" }}>
          <div className="font-display text-2xl font-bold text-yellow">Test coming soon</div>
          <p className="text-sm text-white/65 mt-2">We have viewer data for 28 real shows, but not their scripts yet. Once we add the scripts, this page will show how many real drop-off moments we caught. Until then, we don&apos;t show an accuracy number, because we haven&apos;t measured one.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card"><div className="text-xs text-white/50 uppercase">Real drop-offs we caught</div><div className="text-3xl font-semibold">{b.summary.caught} / {b.summary.total}</div><div className="text-xs text-white/50">{Math.round((100 * b.summary.caught) / Math.max(1, b.summary.total))}%</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">Random guessing</div><div className="text-3xl font-semibold">{b.summary.baselineCaught} / {b.summary.total}</div><div className="text-xs text-white/50">for comparison</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">How closely we match</div><div className="text-3xl font-semibold">{b.summary.spearman.toFixed(2)}</div><div className="text-xs text-white/50">−1 to 1, higher is better</div></div>
            <div className="card"><div className="text-xs text-white/50 uppercase">Shows tested</div><div className="text-3xl font-semibold">{b.summary.videos}</div><div className="text-xs text-white/50">never seen before</div></div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {b.videos.map((v) => {
              const meta = videoById(v.id);
              return meta && (
                <div key={v.id} className="card">
                  <div className="text-sm font-medium line-clamp-1">{meta.title}</div>
                  <div className="text-xs text-white/50 mb-2">{meta.genre} · caught {v.caught} of {v.total}</div>
                  <MiniHeat h={meta.heatmap} pred={v.predicted} />
                  <div className="text-[10px] text-white/40 mt-1">bars = real viewers · pink line = our prediction</div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="card space-y-2">
        <h2 className="font-display text-xl font-bold">What real viewer data already tells us</h2>
        <ul className="text-sm text-white/70 list-disc pl-5 space-y-1">
          <li>In {introHigh} of {VIDEOS.length} shows, lots of people rewatch the very start, mostly because videos autoplay. So we ignore the first few seconds when we look for drop-offs.</li>
          <li>We found {navCount} sudden spikes across {navVideos} shows where viewers were just skipping ahead to the next episode, not watching closely. We leave those out too.</li>
          <li>Real viewer data comes in chunks of {Math.round(Math.min(...VIDEOS.map((v) => v.bucketSec)))}–{Math.round(Math.max(...VIDEOS.map((v) => v.bucketSec)))} seconds, so we predict in roughly 5-second chunks, not exact seconds.</li>
        </ul>
      </div>
    </div>
  );
}
