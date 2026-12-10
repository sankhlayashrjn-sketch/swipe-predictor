import Analyzer from "@/components/Analyzer";
import { GENRES } from "@/lib/library";
import { PATTERNS } from "@/lib/patterns";

export default function Home() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">Find the <span className="glow-text">swipe</span> before you film.</h1>
        <p className="text-white/60 text-sm mt-1">Paste a micro-drama episode script. We estimate its timeline, score every ~5 seconds for attention, mark likely drop-offs, and rewrite the weak moments.</p>
      </div>
      <Analyzer genres={GENRES} patterns={PATTERNS.map((p) => ({ id: p.id, name: p.name }))} />
    </div>
  );
}
