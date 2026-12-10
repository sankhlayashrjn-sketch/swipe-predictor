import Analyzer from "@/components/Analyzer";
import Hero from "@/components/Hero";
import { GENRES } from "@/lib/library";
import { PATTERNS } from "@/lib/patterns";

export default function Home() {
  return (
    <div className="space-y-10">
      <Hero />
      <Analyzer genres={GENRES} patterns={PATTERNS.map((p) => ({ id: p.id, name: p.name }))} />
    </div>
  );
}
