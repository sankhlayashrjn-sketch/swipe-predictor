"use client";
import { useEffect, useState } from "react";
import gsap from "gsap";
import { ownerId } from "@/lib/owner";

type Row = { id: string; title: string; genre: string; latest_version: number; latest_score: number | null; updated_at: string };
type Version = { version: number; text: string; source: string; score: number | null; hook: number | null; ending: number | null; created_at: string };
const heat = (v: number) => `hsl(${Math.round((v / 100) * 130)} 88% ${v < 50 ? 55 : 50}%)`;
const SOURCE: Record<string, string> = { new: "First draft", edit: "Your edit", rewrite: "AI rewrite of one moment", "auto-fix": "AI fixed all weak moments" };
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function MyScripts() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [versions, setVersions] = useState<Record<string, Version[]>>({});
  const [peek, setPeek] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/scripts?owner=${ownerId()}`).then((r) => r.json()).then((j) => {
      if (j.error) setErr(j.error); else { setRows(j.scripts); setEnabled(j.enabled); }
    }).catch(() => setErr("Couldn't load your scripts."));
  }, []);
  useEffect(() => {
    if (rows?.length) gsap.fromTo(".ms-card", { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.4, ease: "power3.out" });
  }, [rows]);

  async function toggle(id: string) {
    if (open === id) return setOpen(null);
    setOpen(id);
    if (!versions[id]) {
      const r = await fetch(`/api/scripts/${id}?owner=${ownerId()}`); const j = await r.json();
      if (r.ok) setVersions((v) => ({ ...v, [id]: j.versions }));
    }
  }
  async function remove(id: string, title: string) {
    if (!confirm(`Delete “${title}” and all its versions? This can't be undone.`)) return;
    const r = await fetch(`/api/scripts/${id}?owner=${ownerId()}`, { method: "DELETE" });
    if (r.ok) setRows((x) => x?.filter((s) => s.id !== id) ?? null);
  }

  if (err) return <p className="text-[#ff8080]">{err}</p>;
  if (!enabled) return <p className="text-white/60">Saving isn&apos;t switched on for this site yet.</p>;
  if (!rows) return <p className="text-white/50">Loading your scripts…</p>;
  if (!rows.length) return (
    <div className="brut text-center py-10" style={{ ["--shadow" as string]: "var(--lime)" }}>
      <div className="font-display text-2xl font-bold">Nothing here yet</div>
      <p className="text-white/60 mt-2">Check a script on the <a href="/" className="underline text-lime">Try it</a> page and it will be saved here automatically.</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/40">Saved on this browser. Open this page on the same browser to see them again.</p>
      {rows.map((s) => (
        <div key={s.id} className="ms-card brut" style={{ ["--shadow" as string]: s.latest_score !== null && s.latest_score < 50 ? "var(--pink)" : "var(--lime)" }}>
          <div className="flex flex-wrap items-center gap-4">
            <div className="font-display text-4xl font-extrabold w-14 text-center" style={{ color: s.latest_score === null ? "#888" : heat(s.latest_score) }}>{s.latest_score ?? "–"}</div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold truncate">{s.title}</div>
              <div className="text-xs text-white/50">{s.genre} · {s.latest_version} version{s.latest_version > 1 ? "s" : ""} · last worked on {when(s.updated_at)}</div>
            </div>
            <a href={`/?script=${s.id}&v=${s.latest_version}`} className="btn btn-primary">Open</a>
            <button className="btn btn-ghost" onClick={() => toggle(s.id)} aria-expanded={open === s.id}>{open === s.id ? "Hide history" : "History"}</button>
            <button className="btn btn-ghost !px-3" onClick={() => remove(s.id, s.title)} aria-label={`Delete ${s.title}`}>Delete</button>
          </div>
          {open === s.id && (
            <ol className="mt-4 space-y-2 border-t-2 border-white/10 pt-4">
              {!versions[s.id] && <li className="text-xs text-white/50">Loading…</li>}
              {versions[s.id]?.map((v) => (
                <li key={v.version} className="rounded-xl bg-black/30 border-2 border-white/10 p-3">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono text-white/50">v{v.version}</span>
                    <b>{SOURCE[v.source] ?? v.source}</b>
                    <span className="text-white/45 text-xs">{when(v.created_at)}</span>
                    {v.score !== null && <span className="ml-auto text-xs">Watch score <b style={{ color: heat(v.score) }}>{v.score}</b></span>}
                    <button className="text-xs underline text-white/60 hover:text-lime cursor-pointer" onClick={() => setPeek(peek === `${s.id}-${v.version}` ? null : `${s.id}-${v.version}`)}>{peek === `${s.id}-${v.version}` ? "Hide text" : "Read"}</button>
                    <a className="text-xs underline text-lime" href={`/?script=${s.id}&v=${v.version}`}>Open this version</a>
                  </div>
                  {peek === `${s.id}-${v.version}` && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-xs font-mono text-white/80">{v.text}</pre>}
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}
