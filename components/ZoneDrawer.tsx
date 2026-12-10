"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { Analysis, ScoredWindow } from "@/lib/types";

const heat = (v: number) => `hsl(${Math.round((v / 100) * 130)} 88% ${v < 50 ? 55 : 50}%)`;
const METRICS = ["hook", "conflict", "curiosity", "emotion", "pace", "clarity"] as const;

export default function ZoneDrawer({ r, w, names, script, onClose, onApply, onNav, busy }: {
  r: Analysis; w: ScoredWindow; names: Record<string, string>; script: string; genre: string;
  onClose: () => void; onApply: (s: string) => void; onNav: (d: number) => void; busy: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [rw, setRw] = useState<{ oldText: string; newLines: string[]; lineIdx: number[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const lineIdx = [...new Set(w.beatIds.map((b) => r.beats[b]?.lineIndex).filter((x): x is number => x !== undefined))].sort((a, b) => a - b);
  const lines = script.split(/\r?\n/);
  const isDrop = r.dropoffs.some((d) => d.windowIds.includes(w.id));
  const penalties = (w.score.rules ?? []).filter((x) => x.effect < 0);
  const boosts = (w.score.rules ?? []).filter((x) => x.effect > 0);
  const canRewrite = !r.normalized && lineIdx.length > 0 && lineIdx.every((i) => i < lines.length);

  useGSAP(() => {
    gsap.fromTo(".zd-panel", { xPercent: 100 }, { xPercent: 0, duration: 0.5, ease: "expo.out" });
    gsap.fromTo(".zd-bg", { opacity: 0 }, { opacity: 1, duration: 0.3 });
    gsap.fromTo(".zd-bar", { scaleX: 0 }, { scaleX: 1, transformOrigin: "left", stagger: 0.05, duration: 0.6, delay: 0.2, ease: "power3.out" });
    gsap.fromTo(".zd-item", { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, delay: 0.25, duration: 0.4 });
  }, { scope: root });

  const close = () => gsap.to(".zd-panel", { xPercent: 100, duration: 0.3, ease: "power2.in", onComplete: onClose });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") onNav(1); if (e.key === "ArrowLeft") onNav(-1); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  async function rewrite() {
    setLoading(true); setErr("");
    try {
      const res = await fetch("/api/rewrite", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script, lineIdx, problem: w.score.reason, tips: penalties.map((p) => p.tip) }) });
      const j = await res.json();
      if (!res.ok) setErr(j.error ?? "Rewrite failed."); else { setRw(j); setTimeout(() => gsap.fromTo(".zd-new", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "back.out(2)" }), 0); }
    } catch { setErr("Network error."); }
    setLoading(false);
  }
  function apply() {
    if (!rw) return;
    const out = [...lines];
    const first = Math.min(...rw.lineIdx);
    for (const i of [...rw.lineIdx].sort((a, b) => b - a)) out.splice(i, 1);
    out.splice(first, 0, ...rw.newLines);
    onApply(out.join("\n"));
  }

  return (
    <div ref={root} className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Zone ${w.start} to ${w.end} seconds`}>
      <div className="zd-bg absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={close} />
      <aside className="zd-panel absolute right-0 top-0 h-full w-full max-w-xl overflow-y-auto border-l-2 border-ink bg-[#0f0f14] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <span className={`sticker ${isDrop ? "bg-pink" : "bg-lime"}`}>{isDrop ? "swipe zone" : "zone"}</span>
          <span className="font-mono text-sm text-white/60">{w.start}–{w.end}s</span>
          <div className="ml-auto flex gap-1">
            <button className="btn btn-ghost !px-2 !py-1" onClick={() => onNav(-1)} aria-label="Previous window">←</button>
            <button className="btn btn-ghost !px-2 !py-1" onClick={() => onNav(1)} aria-label="Next window">→</button>
            <button className="btn btn-ghost !px-2 !py-1" onClick={close} aria-label="Close">✕</button>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="font-display text-7xl font-extrabold leading-none" style={{ color: heat(w.score.overall) }}>{w.score.overall}</div>
          <div className="text-xs text-white/60 pb-2 space-y-0.5">
            <div>AI judge <b className="text-blue">{w.score.aiOverall}</b> × 75%</div>
            <div>Rules engine <b className="text-lime">{w.score.rulesScore}</b> × 25%</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          {METRICS.map((k) => (
            <div key={k} className="text-xs">
              <div className="flex justify-between text-white/60"><span className="capitalize">{k}</span><span>{w.score[k]}</span></div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="zd-bar h-full rounded-full" style={{ width: `${w.score[k]}%`, background: heat(w.score[k]) }} /></div>
            </div>
          ))}
        </div>

        <div className="zd-item rounded-xl border-2 border-white/10 bg-black/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/40 mb-1">Why (AI judge)</div>
          <p className="text-sm text-white/90">{w.score.reason}</p>
          <p className="text-xs text-white/45 mt-1">{w.score.noEvidence ? "No library evidence" : "Patterns: " + w.score.patternIds.map((p) => names[p] ?? p).join(", ")}</p>
        </div>

        <div className="zd-item space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/40">Rules engine · {w.score.rules?.length ?? 0} fired</div>
          {(w.score.rules ?? []).length === 0 && <p className="text-xs text-white/50">No rule fired here — this score comes from the AI judge.</p>}
          {penalties.map((h) => (
            <div key={h.id} className="rounded-xl border-2 border-[#ff4d4d]/50 bg-[#ff4d4d]/10 p-3 text-sm">
              <div className="flex items-center gap-2"><span className="font-mono text-xs">{h.id}</span><b>{h.name}</b><span className="ml-auto font-mono text-[#ff8080]">{h.effect}</span></div>
              <div className="text-xs text-white/60 mt-0.5">found: {h.evidence}</div>
              <div className="text-xs mt-1 text-yellow">fix: {h.tip}</div>
            </div>
          ))}
          {boosts.map((h) => (
            <div key={h.id} className="rounded-xl border-2 border-lime/40 bg-lime/10 p-3 text-sm">
              <div className="flex items-center gap-2"><span className="font-mono text-xs">{h.id}</span><b>{h.name}</b><span className="ml-auto font-mono text-lime">+{h.effect}</span></div>
              <div className="text-xs text-white/60 mt-0.5">found: {h.evidence}</div>
            </div>
          ))}
        </div>

        <div className="zd-item space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/40">Script in this zone</div>
          <pre className="whitespace-pre-wrap rounded-xl bg-black/50 border-2 border-white/10 p-3 text-xs font-mono">{lineIdx.map((i) => lines[i]).join("\n")}</pre>
          {!rw && (
            <button className="btn btn-pink w-full justify-center" disabled={loading || busy || !canRewrite} onClick={rewrite}>
              {loading ? "Rewriting this moment…" : canRewrite ? "✦ Rewrite this moment" : "Rewrite unavailable (script changed or was normalised)"}
            </button>
          )}
          {err && <p role="alert" className="text-xs text-[#ff8080]">{err}</p>}
          {rw && (
            <div className="zd-new space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-lime">Suggested rewrite</div>
              <pre className="whitespace-pre-wrap rounded-xl bg-lime/10 border-2 border-lime/50 p-3 text-xs font-mono">{rw.newLines.join("\n")}</pre>
              <div className="flex gap-2">
                <button className="btn btn-primary flex-1 justify-center" disabled={busy} onClick={apply}>Apply & re-score</button>
                <button className="btn btn-ghost" disabled={loading} onClick={rewrite}>{loading ? "…" : "Another take"}</button>
              </div>
              <p className="text-[11px] text-white/40">Applying splices only these lines into your script and re-runs the full analysis, so you see the real before → after.</p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
