// Turn an uploaded file into script text: NAME: line / (action) where possible.

const SPEAKER = /^([A-Zऀ-ॿ][\wऀ-ॿ .'’-]{0,30}?)\s*:\s*\S/;

/** SRT / VTT / SBV subtitles → one dialogue line per cue (timestamps and tags removed). */
export function subtitlesToScript(text: string): string {
  const out: string[] = [];
  const blocks = text.replace(/\r/g, "").replace(/^WEBVTT[^\n]*\n/, "").split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean)
      .filter((l) => !/^\d+$/.test(l) && !/-->/.test(l) && !/^\d{1,2}:\d{2}:\d{2}[.,]\d+,\d{1,2}:\d{2}/.test(l) && !/^(NOTE|STYLE|REGION)\b/.test(l));
    if (!lines.length) continue;
    const cue = lines.join(" ").replace(/<[^>]+>/g, "").replace(/\{\\[^}]*\}/g, "").replace(/\s+/g, " ").trim();
    if (!cue) continue;
    if (/^[\[(].*[\])]$/.test(cue)) out.push(cue);                 // [door slams]
    else if (SPEAKER.test(cue)) out.push(cue);                      // already NAME: line
    else if (/^-\s*/.test(cue)) cue.split(/\s*-\s+/).filter(Boolean).forEach((c) => out.push(`VOICE: ${c.replace(/^-\s*/, "")}`));
    else out.push(`VOICE: ${cue}`);
  }
  return out.join("\n");
}

export function rtfToText(rtf: string): string {
  return rtf.replace(/\\par[d]?/g, "\n").replace(/\{\\\*[^{}]*\}/g, "").replace(/\\'[0-9a-f]{2}/gi, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

export function htmlToText(html: string): string {
  return html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .split("\n").map((l) => l.trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Tidy extracted text: trim lines, drop page numbers, collapse blank runs. */
export function tidy(text: string): string {
  return text.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => !/^(page )?\d+( of \d+)?$/i.test(l)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const isMostlyText = (buf: Uint8Array) => {
  const n = Math.min(buf.length, 4000); if (!n) return false;
  let bad = 0; for (let i = 0; i < n; i++) { const c = buf[i]; if (c === 0 || (c < 9) || (c > 13 && c < 32)) bad++; }
  return bad / n < 0.02;
};


export async function extractText(name: string, buf: Uint8Array): Promise<{ text: string; kind: string }> {
  const ext = (name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "");
  const utf8 = () => new TextDecoder("utf-8").decode(buf).replace(/^﻿/, "");
  switch (ext) {
    case "srt": case "vtt": case "sbv": return { text: subtitlesToScript(utf8()), kind: "subtitles" };
    case "docx": {
      const mammoth = await import("mammoth");
      const r = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
      return { text: tidy(r.value), kind: "Word document" };
    }
    case "pdf": {
      const { extractText: pdf, getDocumentProxy } = await import("unpdf");
      const doc = await getDocumentProxy(new Uint8Array(buf));
      const r = await pdf(doc, { mergePages: true });
      return { text: tidy(Array.isArray(r.text) ? r.text.join("\n") : r.text), kind: "PDF" };
    }
    case "rtf": return { text: tidy(rtfToText(utf8())), kind: "RTF" };
    case "html": case "htm": return { text: htmlToText(utf8()), kind: "web page" };
    case "json": {
      try {
        const j = JSON.parse(utf8());
        if (Array.isArray(j.transcript)) return { text: j.transcript.map((x: { text: string }) => `VOICE: ${x.text}`).join("\n"), kind: "transcript" };
      } catch {}
      return { text: utf8(), kind: "JSON" };
    }
    case "doc": throw new Error("Old .doc files aren't supported. In Word, use File → Save As → .docx, then upload again.");
    default:
      if (isMostlyText(buf)) return { text: tidy(utf8()), kind: "text" };
      throw new Error(`Can't read .${ext || "this"} files. Try .txt, .docx, .pdf, .srt or .vtt.`);
  }
}
