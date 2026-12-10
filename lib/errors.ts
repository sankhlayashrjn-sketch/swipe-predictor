export function friendly(e: unknown) {
  const m = (e as Error)?.message ?? "";
  if (/AI unavailable/i.test(m)) return "Our AI is busy right now. Please try again in a minute.";
  if (/not configured/i.test(m)) return "The AI scorer isn't configured yet (missing GEMINI_API_KEY / GEMINI_MODEL).";
  if (/429|quota|rate/i.test(m)) return "The free AI tier is rate-limited right now. Wait a minute and try again.";
  if (/too short/i.test(m)) return m;
  if (/Timed out/i.test(m)) return "This is taking longer than usual. Please try again in a moment.";
  return "The AI returned something we couldn't read. Please try again.";
}
