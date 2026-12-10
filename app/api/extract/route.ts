import { NextResponse } from "next/server";
import { extractText } from "@/lib/extract";

export const maxDuration = 30;
const MAX = 4 * 1024 * 1024;

export async function POST(req: Request) {
  let file: File | null = null;
  try { file = (await req.formData()).get("file") as File | null; } catch {}
  if (!file || typeof file === "string") return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "File is over 4 MB. Upload just the episode script." }, { status: 413 });
  try {
    const { text, kind } = await extractText(file.name, new Uint8Array(await file.arrayBuffer()));
    if (text.trim().length < 10) return NextResponse.json({ error: `We opened the ${kind} but found no readable text (scanned PDFs need OCR first).` }, { status: 422 });
    // Nothing is stored: the text goes straight back to the browser.
    return NextResponse.json({ text: text.slice(0, 20_000), kind, truncated: text.length > 20_000 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Couldn't read that file." }, { status: 422 });
  }
}
