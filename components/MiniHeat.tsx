import type { HeatPoint } from "@/lib/types";
import { isNavigationSpike } from "@/lib/library";

export default function MiniHeat({ h, pred, w = 300, hgt = 36 }: { h: HeatPoint[]; pred?: number[]; w?: number; hgt?: number }) {
  const bw = w / h.length;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${hgt}`} preserveAspectRatio="none" className="block" role="img" aria-label="Most Replayed heatmap">
      {h.map((p, i) => {
        const nav = isNavigationSpike(h, i);
        const edge = i < 2 || i >= h.length - 2;
        return <rect key={i} x={i * bw} y={hgt - p.intensity * hgt} width={Math.max(0.5, bw - 0.5)} height={Math.max(0.5, p.intensity * hgt)}
          fill={nav ? "#facc15" : edge ? "rgba(255,255,255,0.25)" : "#a78bfa"}><title>{`${Math.round(p.startSec)}s · ${p.intensity}${nav ? " · likely navigation" : ""}${edge ? " · intro/outro (ignored)" : ""}`}</title></rect>;
      })}
      {pred && <polyline fill="none" stroke="#e879f9" strokeWidth={1.5} points={pred.map((v, i) => `${i * bw + bw / 2},${hgt - (v / 100) * hgt}`).join(" ")} />}
    </svg>
  );
}
