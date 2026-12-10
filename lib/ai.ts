import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch {}
  const m = t.match(/[\[{][\s\S]*[\]}]/);
  if (m) return JSON.parse(m[0]);
  throw new Error("AI did not return JSON");
}

async function gemini(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL;
  if (!key || !model) throw Object.assign(new Error("Gemini not configured"), { status: 503 });
  const ai = new GoogleGenAI({ apiKey: key });
  const res = await ai.models.generateContent({
    model, contents: prompt,
    config: { temperature: 0, responseMimeType: "application/json" },
  });
  return res.text ?? "";
}

async function groq(prompt: string): Promise<string> {
  const key = process.env.GROQ_API_KEY, model = process.env.GROQ_MODEL;
  if (!key || !model) throw new Error("Groq not configured");
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model, temperature: 0, response_format: { type: "json_object" },
      messages: [{ role: "system", content: "Reply with one JSON object only." }, { role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(50_000),
  });
  if (!r.ok) throw new Error(`Groq ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? "";
}

const isRetryable = (e: unknown) => {
  const s = (e as { status?: number })?.status ?? Number(String((e as Error)?.message).match(/\b(429|5\d\d)\b/)?.[1]);
  return s === 429 || (s >= 500 && s < 600);
};

/** One logical AI call: Gemini with backoff → Groq fallback; zod-validated, one retry on bad JSON. */
export async function callJSON<T>(prompt: string, schema: z.ZodType<T>): Promise<{ data: T; provider: string }> {
  const deadline = Date.now() + 55_000;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    // Gemini with exponential backoff on 429/5xx
    for (let i = 0; i < 3 && Date.now() < deadline - 15_000; i++) {
      try {
        const raw = await gemini(prompt);
        const parsed = schema.safeParse(extractJson(raw));
        if (parsed.success) return { data: parsed.data, provider: `gemini:${process.env.GEMINI_MODEL}` };
        lastErr = new Error("Gemini JSON failed validation: " + parsed.error.message.slice(0, 300));
        break; // bad JSON → go to next attempt / fallback
      } catch (e) {
        lastErr = e;
        if (!isRetryable(e)) break;
        await sleep(1000 * 2 ** i);
      }
    }
    for (let i = 0; i < 3 && Date.now() < deadline - 8_000; i++) {
      try {
        const raw = await groq(prompt);
        const parsed = schema.safeParse(extractJson(raw));
        if (parsed.success) return { data: parsed.data, provider: `groq:${process.env.GROQ_MODEL}` };
        lastErr = new Error("Groq JSON failed validation: " + parsed.error.message.slice(0, 300));
        break;
      } catch (e) {
        lastErr = e;
        if (!isRetryable(e)) break;
        const wait = Number(String((e as Error).message).match(/try again in ([\d.]+)s/)?.[1] ?? 0);
        await sleep(Math.min(15_000, Math.max(2000 * 2 ** i, wait * 1000 + 300)));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("AI call failed");
}

export function withTimeout<T>(p: Promise<T>, ms = 60_000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("Timed out after 60 s")), ms))]);
}
