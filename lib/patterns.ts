import pj from "@/data/patterns.json";
import type { Pattern } from "./types";
export const PATTERN_FILE = pj as unknown as { status: string; note: string; patterns: Pattern[] };
export const PATTERNS: Pattern[] = PATTERN_FILE.patterns;
export const patternById = (id: string) => PATTERNS.find((p) => p.id === id);
