"use client";
import { useRef, useState } from "react";
import { ACCEPT } from "@/lib/extract-accept";

export default function Upload({ onText }: { onText: (text: string, note: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [state, setState] = useState<{ busy?: boolean; msg?: string; err?: boolean }>({});

  async function send(f: File) {
    setState({ busy: true, msg: `Reading ${f.name}…` });
    const fd = new FormData(); fd.append("file", f);
    try {
      const r = await fetch("/api/extract", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) return setState({ msg: j.error ?? "Couldn't read that file.", err: true });
      onText(j.text, `${f.name} (${j.kind})`);
      setState({ msg: `Loaded ${f.name}${j.truncated ? " — trimmed to the first 20,000 characters" : ""}` });
    } catch { setState({ msg: "Upload failed. Check your connection.", err: true }); }
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) send(f); }}
      onClick={() => input.current?.click()} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
      aria-label="Upload a script file"
      className={`flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3 cursor-pointer transition ${drag ? "border-lime bg-lime/10 scale-[1.01]" : "border-white/20 hover:border-pink hover:bg-pink/5"}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-pink shrink-0" aria-hidden><path d="M12 16V4m0 0l-4 4m4-4l4 4" /><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" /></svg>
      <div className="text-sm">
        <b>{state.busy ? state.msg : "Drop a script file or click to upload"}</b>
        <div className="text-xs text-white/50">.txt · .docx · .pdf · .srt · .vtt · .rtf · .md and more · max 4 MB · never stored</div>
      </div>
      {state.msg && !state.busy && <span role="status" className={`ml-auto text-xs font-semibold ${state.err ? "text-[#ff8080]" : "text-lime"}`}>{state.msg}</span>}
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) send(f); e.target.value = ""; }} />
    </div>
  );
}
