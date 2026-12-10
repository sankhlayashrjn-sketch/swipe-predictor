"use client";
import { useState } from "react";
import { STRONG_SAMPLE, WEAK_SAMPLE } from "@/lib/samples";
import type { Analysis } from "@/lib/types";
import Results, { ScoreCards } from "./Results";

type Fix = { before: Analysis; after: Analysis; newScript: string; improved: boolean; changes: { start: number; end: number; oldText: string; newText: string; reason: string }[] };

export default function Analyzer({ genres, patterns }: { genres: string[]; patterns: { id: string; name: string }[] }) {
  const [script, setScript] = useState("");
  const [genre, setGenre] = useState(genres[0]);
  const [res, setRes] = useState<Analysis | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [busy, setBusy] = useState<"" | "analyze" | "fix">("");
  const [err, setErr] = useState("");
  const names = Object.fromEntries(patterns.map((p) => [p.id, p.name]));

  async function post<T>(url: string): Promise<T | null> {
    setErr("");
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script, genre }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? "Something went wrong."); return null; }
      return j as T;
    } catch { setErr("Network error. Please try again."); return null; }
  }
  const run = async () => { setBusy("analyze"); setFix(null); const j = await post<Analysis>("/api/analyze"); if (j) setRes(j); setBusy(""); };
  const doFix = async () => { setBusy("fix"); const j = await post<Fix>("/api/fix"); if (j) { setFix(j); setRes(j.before); } setBusy(""); };

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-ghost" onClick={() => { setScript(WEAK_SAMPLE); setGenre("Family drama"); setRes(null); setFix(null); }}>Load weak sample</button>
          <button className="btn btn-ghost" onClick={() => { setScript(STRONG_SAMPLE); setGenre("Underdog comeback / hidden identity"); setRes(null); setFix(null); }}>Load strong sample</button>
          <select value={genre} onChange={(e) => setGenre(e.target.value)} className="ml-auto rounded-lg bg-white/5 border border-white/15 px-2 py-2 text-sm">
            {genres.map((g) => <option key={g} className="bg-neutral-900">{g}</option>)}
            <option className="bg-neutral-900">Other</option>
          </select>
        </div>
        <textarea value={script} onChange={(e) => setScript(e.target.value)} rows={12}
          placeholder={"NAME: dialogue line\n(Action or direction in brackets)\n[Or square brackets]"}
          className="w-full rounded-lg bg-black/40 border border-white/10 p-3 font-mono text-sm leading-relaxed" />
        <div className="flex items-center gap-3">
          <button className="btn btn-primary" disabled={!!busy || script.trim().length < 10} onClick={run}>{busy === "analyze" ? "Scoring…" : "Predict swipes"}</button>
          {res && res.dropoffs.length > 0 && <button className="btn btn-ghost" disabled={!!busy} onClick={doFix}>{busy === "fix" ? "Rewriting & re-scoring…" : "Fix weak moments & re-score"}</button>}
          <span className="text-xs text-white/40">Your script is never stored — only a hash and an encrypted result.</span>
        </div>
        {err && <p className="text-sm text-red-300">{err}</p>}
      </div>

      {res && <Results r={res} names={names} />}

      {fix && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold">Before vs after the rewrite</h2>
          <p className={`text-sm ${fix.improved ? "text-emerald-300" : "text-amber-300"}`}>
            {fix.improved ? `Retention went from ${fix.before.retentionScore} to ${fix.after.retentionScore}.` : `Honest result: the rewrite did not improve the Retention Score (${fix.before.retentionScore} → ${fix.after.retentionScore}).`}
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <div><div className="text-xs text-white/50 mb-2">Before</div><ScoreCards r={fix.before} /></div>
            <div><div className="text-xs text-white/50 mb-2">After</div><ScoreCards r={fix.after} /></div>
          </div>
          {fix.changes.map((c, i) => (
            <div key={i} className="grid md:grid-cols-2 gap-3">
              <pre className="whitespace-pre-wrap text-xs bg-red-500/10 border border-red-500/20 rounded-lg p-3">{c.oldText}</pre>
              <pre className="whitespace-pre-wrap text-xs bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">{c.newText}</pre>
            </div>
          ))}
          <div className="flex gap-2">
            <button className="btn btn-ghost" onClick={() => { setScript(fix.newScript); setRes(fix.after); setFix(null); }}>Use rewritten script</button>
          </div>
          <Results r={fix.after} names={names} compact />
        </div>
      )}
    </div>
  );
}
