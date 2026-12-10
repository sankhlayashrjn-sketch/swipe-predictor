"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analysis, ScoredWindow } from "@/lib/types";
import ZoneDrawer from "./ZoneDrawer";

gsap.registerPlugin(useGSAP);

export const heat = (v: number) => `hsl(${Math.round((v / 100) * 130)} 88% ${v < 50 ? 55 : 50}%)`;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function CountUp({ to }: { to: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const o = { v: 0 };
    const t = gsap.to(o, { v: to, duration: 1.2, ease: "power3.out", onUpdate: () => { if (el.current) el.current.textContent = String(Math.round(o.v)); } });
    return () => { t.kill(); };
  }, [to]);
  return <span ref={el}>{to}</span>;
}

function Gauge({ v }: { v: number }) {
  const c = 2 * Math.PI * 26;
  const ref = useRef<SVGCircleElement>(null);
  useEffect(() => { if (ref.current) gsap.fromTo(ref.current, { strokeDashoffset: c }, { strokeDashoffset: c * (1 - v / 100), duration: 1.3, ease: "power3.out" }); }, [v, c]);
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
      <circle ref={ref} cx="32" cy="32" r="26" fill="none" stroke={heat(v)} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c} transform="rotate(-90 32 32)" />
    </svg>
  );
}

function Card({ label, value, sub, tone, delta, shadow }: { label: string; value: number | string; sub: string; tone: number; delta?: number; shadow: string }) {
  return (
    <div className="score-card brut brut-hover flex items-center gap-3" style={{ ["--shadow" as string]: shadow }}>
      <Gauge v={tone} />
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">{label}</div>
        <div className="font-display text-3xl font-extrabold leading-none mt-1 flex items-baseline gap-2">
          {typeof value === "number" ? <CountUp to={value} /> : value}
          {delta !== undefined && delta !== 0 && <span className={`text-sm font-bold ${delta > 0 ? "text-lime" : "text-[#ff8080]"}`}>{delta > 0 ? "+" : ""}{delta}</span>}
        </div>
        <div className="text-[11px] text-white/45 mt-1 leading-snug">{sub}</div>
      </div>
    </div>
  );
}

export function ScoreCards({ r, prev }: { r: Analysis; prev?: Analysis | null }) {
  const u = { Likely: 85, Maybe: 55, Unlikely: 20 }[r.unlock];
  const d = (k: "retentionScore" | "hookScore" | "cliffhangerScore") => (prev ? r[k] - prev[k] : undefined);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card label="Retention" value={r.retentionScore} tone={r.retentionScore} delta={d("retentionScore")} shadow="var(--pink)" sub={`avg − 5 × ${r.dropoffs.length} swipe zone(s)`} />
      <Card label="Hook · 0–3 s" value={r.hookScore} tone={r.hookScore} delta={d("hookScore")} shadow="var(--lime)" sub="do they stop scrolling?" />
      <Card label="Cliffhanger · last 5 s" value={r.cliffhangerScore} tone={r.cliffhangerScore} delta={d("cliffhangerScore")} shadow="var(--yellow)" sub="do they want episode +1?" />
      <Card label="Unlock" value={r.unlock} tone={u} shadow="var(--blue)" sub="heuristic: cliffhanger + retention" />
    </div>
  );
}

function Heatmap({ r, onPick, picked }: { r: Analysis; onPick: (w: ScoredWindow) => void; picked: number | null }) {
  const [hover, setHover] = useState<ScoredWindow | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drop = new Set(r.dropoffs.flatMap((d) => d.windowIds));
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    {
      gsap.fromTo(".hm-cell", { scaleY: 0 }, { scaleY: 1, transformOrigin: "bottom", stagger: 0.035, duration: 0.5, ease: "back.out(2)" });
      gsap.fromTo(".hm-playhead", { left: "0%", opacity: 1 }, { left: "100%", duration: 1.8, ease: "power1.inOut", delay: 0.3, onComplete: () => { gsap.to(".hm-playhead", { opacity: 0, duration: 0.3 }); } });
      gsap.fromTo(".hm-flag", { y: -14, opacity: 0, scale: 0.5 }, { y: 0, opacity: 1, scale: 1, stagger: 0.15, delay: 1.4, ease: "back.out(3)", duration: 0.5 });
    }
  }, { scope: root, dependencies: [r.hash] });
  const show = hover ?? (picked !== null ? r.windows[picked] : null);
  return (
    <div ref={root} className="brut" style={{ ["--shadow" as string]: "var(--pink)" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
        <h2 className="font-display text-2xl font-bold">Swipe heatmap</h2>
        <span className="text-xs text-white/50">tap any block to see why + fix it · {fmt(r.duration)} estimated</span>
      </div>
      <div className="relative">
        <div className="flex h-32 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
          {r.windows.map((w) => {
            const isDrop = drop.has(w.id);
            return (
              <button key={w.id} type="button" onMouseEnter={() => setHover(w)} onFocus={() => setHover(w)} onClick={() => onPick(w)}
                aria-label={`${w.start} to ${w.end} seconds, score ${w.score.overall}${isDrop ? ", swipe zone" : ""}`}
                className={`group relative h-full cursor-pointer rounded-md border-2 bg-white/[0.06] transition-transform hover:-translate-y-1 ${picked === w.id ? "border-ink -translate-y-1" : isDrop ? "border-pink/70" : "border-white/10"}`}
                style={{ flex: w.end - w.start }}>
                <span className="hm-cell absolute inset-x-0 bottom-0 rounded-[4px] group-hover:brightness-125" style={{ height: `${Math.max(14, w.score.overall)}%`, background: heat(w.score.overall) }} />
                <span className="absolute inset-x-0 bottom-1 text-center font-mono text-[10px] font-bold text-[#0a0a0d] mix-blend-normal">{w.score.overall}</span>
                {isDrop && r.dropoffs.some((d) => d.windowIds[0] === w.id) && (
                  <span className="hm-flag absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap sticker bg-pink !text-[10px] !px-2 !py-0.5 rotate-[-4deg]">swipe!</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="hm-playhead pointer-events-none absolute top-0 bottom-0 w-[3px] bg-white shadow-[0_0_14px_white]" style={{ left: 0, opacity: 0 }} />
      </div>
      <div className="flex justify-between text-[11px] text-white/40 mt-2 font-mono"><span>0:00</span><span>red = likely swipe · green = locked in · bar height = score</span><span>{fmt(r.duration)}</span></div>
      <div className="mt-4 min-h-16 rounded-xl bg-black/40 border-2 border-white/10 p-3 text-sm">
        {show ? (
          <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
            <span className="font-mono text-white/60">{show.start}–{show.end}s</span>
            <span className="font-display font-extrabold text-lg" style={{ color: heat(show.score.overall) }}>{show.score.overall}</span>
            <span className="text-white/80 flex-1 min-w-60">{show.score.reason}</span>
            {show.score.rules?.length > 0 && <span className="text-xs text-white/50">{show.score.rules.length} rule(s) fired · click for fixes</span>}
          </div>
        ) : <span className="text-white/40 text-xs">Hover to peek · click to open the fix panel.</span>}
      </div>
    </div>
  );
}

function Chart({ r, onPick }: { r: Analysis; onPick: (w: ScoredWindow) => void }) {
  const data = r.windows.map((w) => ({ id: w.id, t: +((w.start + w.end) / 2).toFixed(1), overall: w.score.overall, ai: w.score.aiOverall, rules: w.score.rulesScore, range: `${w.start}–${w.end}s` }));
  return (
    <div className="brut" style={{ ["--shadow" as string]: "var(--yellow)" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="font-display text-xl font-bold">Attention over time</h2>
        <div className="flex gap-3 text-xs text-white/60">
          <span className="flex items-center gap-1"><i className="inline-block w-4 h-[3px] bg-pink" /> final score</span>
          <span className="flex items-center gap-1"><i className="inline-block w-4 h-[2px] bg-blue" /> AI judge</span>
          <span className="flex items-center gap-1"><i className="inline-block w-4 h-[2px] bg-lime" /> rules engine</span>
          <span className="flex items-center gap-1"><i className="inline-block w-3 h-3 bg-[#ff4d4d]/30" /> swipe zone</span>
        </div>
      </div>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}
            onClick={(e) => { const i = (e as { activeTooltipIndex?: number })?.activeTooltipIndex; if (typeof i === "number") onPick(r.windows[i]); }}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="t" type="number" domain={[0, r.duration]} tickFormatter={(v) => `${v}s`} stroke="rgba(255,255,255,0.4)" fontSize={11} />
            <YAxis domain={[0, 100]} stroke="rgba(255,255,255,0.4)" fontSize={11} />
            {r.dropoffs.map((d, i) => <ReferenceArea key={i} x1={d.start} x2={d.end} fill="#ff4d4d" fillOpacity={0.18} />)}
            <Tooltip cursor={{ stroke: "rgba(255,255,255,0.3)" }} contentStyle={{ background: "#121218", border: "2px solid #f6f3ea", borderRadius: 12, fontSize: 12 }}
              labelFormatter={(_, p) => (p?.[0]?.payload?.range as string) ?? ""} />
            <Line dataKey="ai" name="AI judge" stroke="var(--blue)" strokeWidth={1.5} dot={false} strokeDasharray="4 3" isAnimationActive={false} />
            <Line dataKey="rules" name="Rules engine" stroke="var(--lime)" strokeWidth={1.5} dot={false} strokeDasharray="2 3" isAnimationActive={false} />
            <Line dataKey="overall" name="Final" stroke="var(--pink)" strokeWidth={3} dot={{ r: 3, fill: "var(--pink)" }} activeDot={{ r: 6, cursor: "pointer" }} animationDuration={1200} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function Results({ r, prev, names, script, genre, onApply, busy }: {
  r: Analysis; prev?: Analysis | null; names: Record<string, string>; script: string; genre: string; onApply: (s: string) => void; busy: boolean;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(".score-card", { y: 40, opacity: 0, rotate: () => gsap.utils.random(-4, 4) }, { y: 0, opacity: 1, rotate: 0, stagger: 0.08, duration: 0.7, ease: "back.out(1.8)" });
    gsap.fromTo(".drop-item", { x: -30, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.1, duration: 0.5, delay: 0.6, ease: "power3.out" });
  }, { scope: root, dependencies: [r.hash] });
  const pick = (w: ScoredWindow) => setPicked(w.id);

  return (
    <div ref={root} className="space-y-6">
      {prev && prev.retentionScore !== r.retentionScore && (
        <div className={`sticker ${r.retentionScore > prev.retentionScore ? "bg-lime" : "bg-yellow"} !text-sm`}>
          Retention {prev.retentionScore} → {r.retentionScore} after your edit
        </div>
      )}
      <ScoreCards r={r} prev={prev} />
      <Heatmap r={r} onPick={pick} picked={picked} />
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6">
        <Chart r={r} onPick={pick} />
        <div className="brut space-y-3" style={{ ["--shadow" as string]: "var(--lime)" }}>
          <h2 className="font-display text-xl font-bold">Swipe zones</h2>
          {r.dropoffs.length === 0 && <p className="text-sm text-white/60">No window fell below 50 or crashed 20+ points. Locked in.</p>}
          {r.dropoffs.map((d, i) => (
            <button key={i} type="button" onClick={() => pick(r.windows[d.windowIds[0]])}
              className="drop-item block w-full text-left rounded-xl border-2 border-white/10 hover:border-pink bg-black/30 p-3 cursor-pointer transition space-y-1">
              <div className="flex items-center gap-2">
                <span className="sticker bg-pink !text-[10px]">~{d.start}–{d.end}s</span>
                <span className="text-xs text-white/50">low {d.minOverall}</span>
                <span className="ml-auto text-xs font-bold text-lime">fix →</span>
              </div>
              <div className="text-sm text-white/85">{d.reason}</div>
              <div className="text-xs text-white/50">{d.evidence}</div>
              {d.refs.length > 0 && (
                <div className="text-[11px] text-white/40">Real dips in this genre (heatmap only, content not matched):{" "}
                  {d.refs.map((x) => <a key={x.videoId} href={x.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="underline text-pink/90 mr-2">{x.title.slice(0, 32)}… ({x.note})</a>)}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-white/40">
        {r.language} · {r.genre} · AI {r.provider} + rules engine (75/25 blend){r.cached ? " · cached" : ""}{r.normalized ? " · format normalised by AI" : ""}.
        Timings are estimates (≈2.5 words/s{r.language !== "English" ? "; may differ for Hindi/Hinglish" : ""}), ~5-second windows, not exact seconds.
      </p>
      {picked !== null && r.windows[picked] && (
        <ZoneDrawer key={`${r.hash}-${picked}`} r={r} w={r.windows[picked]} names={names} script={script} genre={genre}
          onClose={() => setPicked(null)} onApply={(s) => { setPicked(null); onApply(s); }} busy={busy}
          onNav={(d) => setPicked((p) => (p === null ? p : Math.max(0, Math.min(r.windows.length - 1, p + d))))} />
      )}
    </div>
  );
}
