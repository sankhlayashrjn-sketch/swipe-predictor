"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { STRONG_SAMPLE, WEAK_SAMPLE } from "@/lib/samples";
import type { Analysis } from "@/lib/types";
import Results, { ScoreCards } from "./Results";
import Upload from "./Upload";

type Fix = { before: Analysis; after: Analysis; newScript: string; improved: boolean; changes: { start: number; end: number; oldText: string; newText: string; reason: string }[] };
const LOADING = ["Reading your script…", "Timing every line…", "Checking the hook…", "Finding the swipe moments…", "Almost there…"];

export default function Analyzer({ genres, patterns }: { genres: string[]; patterns: { id: string; name: string }[] }) {
  const [script, setScript] = useState("");
  const [genre, setGenre] = useState(genres[0]);
  const [res, setRes] = useState<Analysis | null>(null);
  const [prev, setPrev] = useState<Analysis | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [busy, setBusy] = useState<"" | "analyze" | "fix">("");
  const [msg, setMsg] = useState(0);
  const [err, setErr] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const names = Object.fromEntries(patterns.map((p) => [p.id, p.name]));

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setMsg((m) => (m + 1) % LOADING.length), 1400);
    return () => clearInterval(t);
  }, [busy]);

  async function post<T>(url: string, body: object): Promise<T | null> {
    setErr("");
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? "Something went wrong."); return null; }
      return j as T;
    } catch { setErr("Network error. Please try again."); return null; }
  }
  const scrollToResults = () => setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);

  const run = async (s = script, keepPrev = false) => {
    setBusy("analyze"); setFix(null);
    const j = await post<Analysis>("/api/analyze", { script: s, genre });
    if (j) { setPrev(keepPrev ? res : null); setRes(j); scrollToResults(); }
    setBusy("");
  };
  const doFix = async () => { setBusy("fix"); const j = await post<Fix>("/api/fix", { script, genre }); if (j) { setFix(j); setRes(j.before); } setBusy(""); };
  const load = (s: string, g: string) => {
    setScript(s); setGenre(g); setRes(null); setFix(null); setPrev(null);
    gsap.fromTo(".script-box", { scale: 0.98, boxShadow: "0 0 0 0 var(--lime)" }, { scale: 1, boxShadow: "6px 6px 0 0 var(--lime)", duration: 0.4, ease: "back.out(3)" });
  };
  /** Called by the zone drawer after a single-zone rewrite is accepted. */
  const applyZoneRewrite = async (newScript: string) => { setScript(newScript); await run(newScript, true); };

  return (
    <div className="space-y-8">
      <div className="script-box brut space-y-4" style={{ ["--shadow" as string]: "var(--lime)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-lg font-bold mr-2">Your script</span>
          <button className="btn btn-ghost" onClick={() => load(WEAK_SAMPLE, "Family drama")}>Load weak sample</button>
          <button className="btn btn-ghost" onClick={() => load(STRONG_SAMPLE, "Underdog comeback / hidden identity")}>Load strong sample</button>
          <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-white/60">
            Genre
            <select value={genre} onChange={(e) => setGenre(e.target.value)} className="rounded-xl bg-[#16161d] border-2 border-white/20 px-3 py-2 text-sm text-ink cursor-pointer">
              {genres.map((g) => <option key={g}>{g}</option>)}
              <option>Other</option>
            </select>
          </label>
        </div>
        <Upload onText={(t) => { setScript(t); setRes(null); setFix(null); setPrev(null); }} />
        <textarea value={script} onChange={(e) => setScript(e.target.value)} rows={11} aria-label="Episode script"
          placeholder={"VIKRAM: You stole two crore from this company?\n(Meera freezes. Every head turns.)\nMEERA: Check the files!"}
          className="w-full rounded-xl bg-black/50 border-2 border-white/10 focus:border-lime p-4 font-mono text-sm leading-relaxed outline-none transition" />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary text-base" disabled={!!busy || script.trim().length < 10} onClick={() => run()}>
            {busy === "analyze" ? LOADING[msg] : "Predict the swipes →"}
          </button>
          {res && res.dropoffs.length > 0 && (
            <button className="btn btn-pink" disabled={!!busy} onClick={doFix}>{busy === "fix" ? "Fixing all swipe moments (~1 min)…" : "Fix all swipe moments"}</button>
          )}
          <span className="text-xs text-white/40">Never stored — only a hash + an encrypted result.</span>
        </div>
        {busy && <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-1/3 rounded-full bg-gradient-to-r from-pink via-yellow to-lime animate-[loadbar_1.2s_ease-in-out_infinite]" /></div>}
        {err && <p role="alert" className="text-sm font-semibold text-[#ff8080]">{err}</p>}
      </div>

      <div ref={resultsRef} className="scroll-mt-24">
        {res && <Results key={res.hash} r={res} prev={prev} names={names} script={script} genre={genre} onApply={applyZoneRewrite} busy={!!busy} />}
      </div>

      {fix && (
        <div className="brut space-y-4" style={{ ["--shadow" as string]: "var(--blue)" }}>
          <h2 className="font-display text-2xl font-bold">Before vs after</h2>
          <p className={`text-sm font-semibold ${fix.improved ? "text-lime" : "text-yellow"}`}>
            {fix.improved ? `Watch score ${fix.before.retentionScore} → ${fix.after.retentionScore} (+${fix.after.retentionScore - fix.before.retentionScore}).` : `Honest result: the rewrite did not improve the Watch score (${fix.before.retentionScore} → ${fix.after.retentionScore}).`}
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <div><div className="sticker bg-white/80 mb-2">before</div><ScoreCards r={fix.before} /></div>
            <div><div className="sticker bg-lime mb-2">after</div><ScoreCards r={fix.after} /></div>
          </div>
          {fix.changes.map((c, i) => (
            <div key={i} className="grid md:grid-cols-2 gap-3">
              <pre className="whitespace-pre-wrap text-xs bg-[#ff4d4d]/10 border-2 border-[#ff4d4d]/40 rounded-xl p-3 line-through decoration-[#ff4d4d]/50">{c.oldText}</pre>
              <pre className="whitespace-pre-wrap text-xs bg-lime/10 border-2 border-lime/50 rounded-xl p-3">{c.newText}</pre>
            </div>
          ))}
          <button className="btn btn-primary" onClick={() => { setPrev(fix.before); setScript(fix.newScript); setRes(fix.after); setFix(null); }}>Use rewritten script</button>
        </div>
      )}
    </div>
  );
}
