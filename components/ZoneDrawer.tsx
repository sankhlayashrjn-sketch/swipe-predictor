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
  // If we had to tidy a messy script, the timeline points at the tidied lines, so rewrite those.
  const base = r.normalized && r.tidied ? r.tidied : script;
  const lines = base.split(/\r?\n/);
  const drop = r.dropoffs.find((d) => d.windowIds.includes(w.id));
  const isDrop = !!drop;
  const penalties = (w.score.rules ?? []).filter((x) => x.effect < 0);
  const boosts = (w.score.rules ?? []).filter((x) => x.effect > 0);
  // Rewrite needs the lines we scored to still be where they were (the user may have edited the box since).
  const canRewrite = lineIdx.length > 0 && w.beatIds.every((b) => { const bt = r.beats[b]; return !bt || (lines[bt.lineIndex] ?? "").includes(bt.text.slice(0, 40)); });

  useGSAP(() => {
    gsap.fromTo(".zd-panel", { xPercent: 100 }, { xPercent: 0, duration: 0.5, ease: "expo.out" });
    gsap.fromTo(".zd-bg", { opacity: 0 }, { opacity: 1, duration: 0.3 });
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
        body: JSON.stringify({ script: base, lineIdx, problem: w.score.reason, tips: penalties.map((p) => p.tip) }) });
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
          <span className={`sticker ${isDrop ? "bg-pink" : "bg-lime"}`}>{isDrop ? "viewers swipe here" : "this moment"}</span>
          {w.rescored && <span className="sticker bg-lime">↻ re-checked</span>}
          <span className="font-mono text-sm text-white/60">{w.start}–{w.end}s</span>
          <div className="ml-auto flex gap-1">
            <button className="btn btn-ghost !px-2 !py-1" onClick={() => onNav(-1)} aria-label="Previous window">←</button>
            <button className="btn btn-ghost !px-2 !py-1" onClick={() => onNav(1)} aria-label="Next window">→</button>
            <button className="btn btn-ghost !px-2 !py-1" onClick={close} aria-label="Close">✕</button>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="font-display text-7xl font-extrabold leading-none" style={{ color: heat(w.score.overall) }}>{w.score.overall}</div>
          <div className="pb-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/40">Watch score</div>
            <div className="font-display text-xl font-bold">{w.score.overall < 35 ? "Most viewers swipe here" : w.score.overall < 50 ? "Many viewers swipe here" : w.score.overall < 70 ? "Some viewers drift off" : "Viewers stay hooked"}</div>
          </div>
        </div>

        <div className="zd-item rounded-xl border-2 border-white/10 bg-black/40 p-4 space-y-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/40 mb-1">Why</div>
            <p className="text-sm text-white/90">{w.score.reason}</p>
            {penalties.length > 0 && <ul className="mt-2 space-y-1">{penalties.map((h) => <li key={h.id} className="text-sm text-white/75 flex gap-2"><span className="text-[#ff8080]">✕</span><span><b>{h.name}</b> <span className="text-white/45">— {h.evidence}</span></span></li>)}</ul>}
            {boosts.length > 0 && <ul className="mt-1 space-y-1">{boosts.map((h) => <li key={h.id} className="text-sm text-white/75 flex gap-2"><span className="text-lime">✓</span><span><b>{h.name}</b> <span className="text-white/45">— {h.evidence}</span></span></li>)}</ul>}
          </div>
          {penalties.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-yellow mb-1">How to fix it</div>
              <ul className="space-y-1">{[...new Set(penalties.map((h) => h.tip))].map((t) => <li key={t} className="text-sm text-white/85 flex gap-2"><span className="text-yellow">→</span>{t}</li>)}</ul>
            </div>
          )}
        </div>

        <details className="zd-item rounded-xl border-2 border-white/10 bg-black/30 p-3 text-xs text-white/60 [&_summary]:cursor-pointer">
          <summary className="font-semibold text-white/70">How we calculated this score</summary>
          <div className="mt-3 space-y-3">
            <p>We combine two things: an AI reading the scene like a viewer would (it gave {w.score.aiOverall}), and our own script checks listed above (they gave {w.score.rulesScore}). The AI counts for three quarters of the score.</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {METRICS.map((k) => (
                <div key={k}>
                  <div className="flex justify-between"><span className="capitalize">{k}</span><span>{w.score[k]}</span></div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${w.score[k]}%`, background: heat(w.score[k]) }} /></div>
                </div>
              ))}
            </div>
            
            {drop && drop.refs.length > 0 && <p>See where real viewers lost interest in similar shows: {drop.refs.map((x) => <a key={x.videoId} href={x.url} target="_blank" rel="noreferrer" className="underline text-pink mr-2">{x.title.slice(0, 30)}… ({x.note})</a>)}</p>}
          </div>
        </details>

        <div className="zd-item space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/40">Your lines here</div>
          <pre className="whitespace-pre-wrap rounded-xl bg-black/50 border-2 border-white/10 p-3 text-xs font-mono">{lineIdx.map((i) => lines[i]).join("\n")}</pre>
          {!rw && (
            <button className="btn btn-pink w-full justify-center" disabled={loading || busy || !canRewrite} onClick={rewrite}>
              {loading ? "Rewriting this moment…" : canRewrite ? "✦ Rewrite this moment" : "Re-check the script first: it was edited after scoring"}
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
              <p className="text-[11px] text-white/40">Only these lines change. We re-score the whole episode so you see the real before and after.</p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
