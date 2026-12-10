"use client";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analysis, ScoredWindow } from "@/lib/types";

export const heat = (v: number) => `hsl(${Math.round((v / 100) * 130)} 70% ${v < 50 ? 45 : 40}%)`;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Card({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: number }) {
  return (
    <div className="card">
      <div className="text-xs uppercase tracking-wide text-white/50">{label}</div>
      <div className="text-3xl font-semibold mt-1 flex items-center gap-2">
        <span className="inline-block size-2.5 rounded-full" style={{ background: heat(tone) }} />{value}
      </div>
      <div className="text-xs text-white/50 mt-1">{sub}</div>
    </div>
  );
}

export function ScoreCards({ r }: { r: Analysis }) {
  const u = { Likely: 85, Maybe: 55, Unlikely: 20 }[r.unlock];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Card label="Retention" value={`${r.retentionScore}`} tone={r.retentionScore} sub={`time-weighted mean − 5 × ${r.dropoffs.length} drop-off(s)`} />
      <Card label="Hook (0–3 s)" value={`${r.hookScore}`} tone={r.hookScore} sub="overall score of the first 3 seconds" />
      <Card label="Cliffhanger (last 5 s)" value={`${r.cliffhangerScore}`} tone={r.cliffhangerScore} sub="overall score of the final 5 seconds" />
      <Card label="Unlock prediction" value={r.unlock} tone={u} sub="heuristic from Cliffhanger + Retention" />
    </div>
  );
}

function Heatmap({ r, names }: { r: Analysis; names: Record<string, string> }) {
  const [hover, setHover] = useState<ScoredWindow | null>(null);
  const drop = new Set(r.dropoffs.flatMap((d) => d.windowIds));
  return (
    <div className="card">
      <div className="flex justify-between text-xs text-white/50 mb-2"><span>Attention heatmap, ~5 s windows (hover for details)</span><span>{fmt(r.duration)} estimated</span></div>
      <div className="flex h-12 gap-[2px]" onMouseLeave={() => setHover(null)}>
        {r.windows.map((w) => (
          <div key={w.id} onMouseEnter={() => setHover(w)} title={`${w.start}–${w.end}s: ${w.score.overall}`}
            className={`relative rounded-[3px] cursor-pointer ${drop.has(w.id) ? "ring-2 ring-white/80" : ""} ${hover?.id === w.id ? "opacity-100" : "opacity-90"}`}
            style={{ flex: w.end - w.start, background: heat(w.score.overall) }} />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-white/40 mt-1"><span>0:00</span><span>red = likely swipe · green = holds attention · white ring = drop-off</span><span>{fmt(r.duration)}</span></div>
      <div className="mt-3 min-h-24 text-sm">
        {hover ? (
          <div className="space-y-1">
            <div className="font-medium">{hover.start}–{hover.end} s · overall <b>{hover.score.overall}</b></div>
            <div className="text-xs text-white/60 flex flex-wrap gap-x-3">
              {(["hook", "conflict", "curiosity", "emotion", "pace", "clarity"] as const).map((k) => <span key={k}>{k} {hover.score[k]}</span>)}
            </div>
            <div className="text-white/80">{hover.score.reason}</div>
            <div className="text-xs text-white/50">{hover.score.noEvidence ? "No library evidence" : "Patterns: " + hover.score.patternIds.map((p) => names[p] ?? p).join(", ")}</div>
          </div>
        ) : <div className="text-white/40 text-xs">Hover a window to see its scores and why.</div>}
      </div>
    </div>
  );
}

function Chart({ r }: { r: Analysis }) {
  const data = r.windows.map((w) => ({ t: +((w.start + w.end) / 2).toFixed(1), overall: w.score.overall, range: `${w.start}–${w.end}s` }));
  return (
    <div className="card">
      <div className="text-xs text-white/50 mb-2">Predicted attention over time (shaded = drop-off)</div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="t" type="number" domain={[0, r.duration]} tickFormatter={(v) => `${v}s`} stroke="rgba(255,255,255,0.4)" fontSize={11} />
            <YAxis domain={[0, 100]} stroke="rgba(255,255,255,0.4)" fontSize={11} />
            {r.dropoffs.map((d, i) => <ReferenceArea key={i} x1={d.start} x2={d.end} fill="#ef4444" fillOpacity={0.15} />)}
            <Tooltip contentStyle={{ background: "#151821", border: "1px solid rgba(255,255,255,0.15)", fontSize: 12 }}
              labelFormatter={(_, p) => (p?.[0]?.payload?.range as string) ?? ""} />
            <Line dataKey="overall" stroke="#e879f9" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function Results({ r, names, compact }: { r: Analysis; names: Record<string, string>; compact?: boolean }) {
  return (
    <div className="space-y-4">
      {!compact && <ScoreCards r={r} />}
      <Heatmap r={r} names={names} />
      <Chart r={r} />
      <div className="card space-y-3">
        <h2 className="font-semibold">Likely drop-off points</h2>
        {r.dropoffs.length === 0 && <p className="text-sm text-white/60">No window fell below 50 or dropped 20+ points. Nice.</p>}
        {r.dropoffs.map((d, i) => (
          <div key={i} className="border-l-2 border-red-400 pl-3 space-y-1">
            <div className="text-sm font-medium">~{d.start}–{d.end} s · lowest score {d.minOverall}</div>
            <div className="text-sm text-white/80">{d.reason}</div>
            <div className="text-xs text-white/60">{d.evidence}</div>
            {d.refs.length > 0 && (
              <div className="text-xs text-white/50">Real dips in this genre (heatmap only, content not matched):{" "}
                {d.refs.map((x) => <a key={x.videoId} href={x.url} target="_blank" rel="noreferrer" className="underline text-fuchsia-300 mr-2">{x.title.slice(0, 40)}… ({x.note})</a>)}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-white/40">
        {r.language} · genre {r.genre} · scorer {r.provider}{r.cached ? " · cached result" : ""}{r.normalized ? " · script format was normalised by AI first" : ""}.
        Timings are estimates (≈2.5 words/s{r.language !== "English" ? "; may differ for Hindi/Hinglish" : ""}), predicted in ~5-second windows, not exact seconds.
      </p>
    </div>
  );
}
