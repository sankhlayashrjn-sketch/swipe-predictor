import lib from "@/data/reference_library.json";
import type { HeatPoint, Video } from "./types";

export const LIBRARY = lib as unknown as { name: string; collectedOn: string; source: string; note: string; genres: string[]; videos: Video[] };
export const GENRES: string[] = LIBRARY.genres;
export const VIDEOS: Video[] = LIBRARY.videos;
export const videoById = (id: string) => VIDEOS.find((v) => v.id === id);

/** Single-bucket spike with near-zero neighbours on both sides (episode-boundary skipping). */
export function isNavigationSpike(h: HeatPoint[], i: number, near = 0.08): boolean {
  if (i <= 0 || i >= h.length - 1) return false;
  const v = h[i].intensity, a = h[i - 1].intensity, b = h[i + 1].intensity;
  return v >= 0.3 && a <= near && b <= near;
}

/** Indices eligible for peak/dip analysis: excludes first/last 2 buckets and navigation spikes. */
export function eligibleIdx(h: HeatPoint[]): number[] {
  const out: number[] = [];
  for (let i = 2; i < h.length - 2; i++) if (!isNavigationSpike(h, i)) out.push(i);
  return out;
}

export function quantileIdx(h: HeatPoint[], frac: number, which: "top" | "bottom"): number[] {
  const idx = eligibleIdx(h).sort((x, y) => h[x].intensity - h[y].intensity);
  const n = Math.max(1, Math.round(idx.length * frac));
  return which === "bottom" ? idx.slice(0, n) : idx.slice(-n);
}

export const ytAt = (id: string, sec: number) => `https://www.youtube.com/watch?v=${id}&t=${Math.max(0, Math.floor(sec))}s`;
export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
