import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { derive, hashOf } from "../lib/analyze";
import { extractText, htmlToText, rtfToText, subtitlesToScript } from "../lib/extract";
import { eligibleIdx, isNavigationSpike } from "../lib/library";
import { buildWindows, detectLanguage, formatQuality, parseBeats, wordCount } from "../lib/parser";
import { evalRules } from "../lib/rules";
import { splice } from "../lib/rewrite";
import { STRONG_SAMPLE, WEAK_SAMPLE } from "../lib/samples";
import type { ScoredWindow } from "../lib/types";

describe("parser", () => {
  it("times dialogue at words/2.5 + 0.3 s", () => {
    const [b] = parseBeats("ANNA: one two three four five");
    assert.equal(b.kind, "dialogue"); assert.equal(b.speaker, "ANNA");
    assert.equal(b.end - b.start, 2.3);
  });
  it("times actions at 2 s and pauses at 3.5 s", () => {
    const b = parseBeats("(She opens the door.)\n[Long pause.]");
    assert.deepEqual(b.map((x) => +(x.end - x.start).toFixed(2)), [2, 3.5]);
  });
  it("ignores parentheticals when counting words", () => assert.equal(wordCount("(softly) I know"), 2));
  it("first window is 0–3 s, then ~5 s windows that cover the whole script", () => {
    const w = buildWindows(parseBeats(WEAK_SAMPLE));
    assert.equal(w[0].start, 0); assert.equal(w[0].end, 3);
    assert.equal(w[1].end - w[1].start, 5);
    const last = parseBeats(WEAK_SAMPLE).at(-1)!.end;
    assert.ok(Math.abs(w.at(-1)!.end - last) < 0.11);
  });
  it("scores format quality", () => {
    assert.equal(formatQuality("A: hi\n(nods)"), 1);
    assert.ok(formatQuality("just some prose\nmore prose") < 0.6);
  });
  it("detects Hindi and Hinglish", () => {
    assert.equal(detectLanguage("राहुल: तुम कहाँ थे?"), "Hindi (Devanagari)");
    assert.equal(detectLanguage("RAHUL: Tum kya kar rahe ho yaar, mujhe batao, kyun nahi aaye?"), "Hinglish");
    assert.equal(detectLanguage(WEAK_SAMPLE), "English");
  });
});

describe("rules engine", () => {
  const beats = parseBeats(WEAK_SAMPLE), wins = buildWindows(beats);
  it("flags a weak cold open on the weak sample", () => {
    assert.ok(evalRules(wins[0], beats, true, false).hits.some((h) => h.id === "R1"));
  });
  it("rewards a slap in the strong sample's opening", () => {
    const sb = parseBeats(STRONG_SAMPLE), sw = buildWindows(sb);
    const r = evalRules(sw[0], sb, true, false);
    assert.ok(r.hits.some((h) => h.id === "B2")); assert.ok(!r.hits.some((h) => h.id === "R1"));
  });
  it("flags a soft ending on the weak sample", () => {
    assert.ok(evalRules(wins.at(-1)!, beats, false, true).hits.some((h) => h.id === "R6"));
  });
  it("every hit carries evidence and a tip; score stays within 0–100", () => {
    for (const w of wins) {
      const r = evalRules(w, beats, w.id === 0, w.id === wins.length - 1);
      assert.ok(r.score >= 0 && r.score <= 100);
      for (const h of r.hits) { assert.ok(h.evidence.length > 0); assert.ok(h.tip.length > 0); }
    }
  });
});

const mk = (scores: number[], step = 5): ScoredWindow[] => scores.map((o, i) => ({
  id: i, start: i * step, end: (i + 1) * step, text: `w${i}`, beatIds: [],
  features: { wordsPerSec: 2, secsSinceHook: 0, isExposition: false, dialogueRatio: 1 },
  score: { hook: o, conflict: o, curiosity: o, emotion: o, pace: o, clarity: o, overall: o, aiOverall: o, rulesScore: o, rules: [], reason: "r", patternIds: [], noEvidence: true },
}));

describe("derived scores", () => {
  it("all-strong episode: no swipe zones, Likely unlock", () => {
    const d = derive(mk([90, 85, 88, 92, 95]), "Family drama");
    assert.equal(d.dropoffs.length, 0); assert.equal(d.unlock, "Likely");
    assert.equal(d.retentionScore, 90);
  });
  it("flags < 50 and falls of 20+, caps each zone at 3 windows, keeps top 3", () => {
    const d = derive(mk([80, 30, 30, 30, 30, 30, 80, 55, 80, 20]), "Family drama");
    assert.ok(d.dropoffs.length <= 3);
    for (const z of d.dropoffs) assert.ok(z.windowIds.length <= 3);
    assert.ok(d.dropoffs.some((z) => z.windowIds.includes(9)));
  });
  it("retention = time-weighted mean − 5 per swipe zone", () => {
    const d = derive(mk([80, 80, 20, 80]), "Other");
    assert.equal(d.dropoffs.length, 1); assert.equal(d.retentionScore, 65 - 5);
  });
  it("evidence line says 'no library evidence' when no pattern matched", () => {
    const d = derive(mk([80, 10, 80]), "Family drama");
    assert.match(d.dropoffs[0].evidence, /no library evidence/i);
  });
  it("unlock thresholds", () => {
    assert.equal(derive(mk([60, 60, 60, 40]), "Other").unlock, "Unlikely");
  });
  it("hash is stable and genre-sensitive", () => {
    assert.equal(hashOf("x", "a"), hashOf("x", "a")); assert.notEqual(hashOf("x", "a"), hashOf("x", "b"));
  });
});

describe("library helpers", () => {
  const h = [1, 0.6, 0.02, 0.9, 0.03, 0.2, 0.3, 0.25, 0.1, 0.2].map((v, i) => ({ startSec: i * 5, intensity: v }));
  it("detects a single-bucket navigation spike", () => { assert.ok(isNavigationSpike(h, 3)); assert.ok(!isNavigationSpike(h, 6)); });
  it("excludes first/last 2 buckets and navigation spikes", () => {
    const e = eligibleIdx(h); assert.ok(!e.includes(0) && !e.includes(1) && !e.includes(9) && !e.includes(3));
  });
});

describe("splice", () => {
  it("replaces lines and keeps the rest in order", () => {
    assert.deepEqual(splice(["a", "b", "c", "d"], [{ idx: [1, 2], repl: ["X"] }]), ["a", "X", "d"]);
    assert.deepEqual(splice(["a", "b", "c", "d"], [{ idx: [0], repl: ["A", "A2"] }, { idx: [3], repl: ["D"] }]), ["A", "A2", "b", "c", "D"]);
  });
});

describe("file extraction", () => {
  it("SRT → dialogue lines without timestamps", () => {
    const s = subtitlesToScript("1\n00:00:01,000 --> 00:00:02,000\n<i>Where were you?</i>\n\n2\n00:00:02,500 --> 00:00:04,000\nMEERA: At the office.\n\n3\n00:00:05,000 --> 00:00:06,000\n[door slams]");
    assert.equal(s, "VOICE: Where were you?\nMEERA: At the office.\n[door slams]");
  });
  it("VTT with header and dash speakers", () => {
    const s = subtitlesToScript("WEBVTT\n\n00:01.000 --> 00:02.000\n- Run!\n- Why?");
    assert.equal(s, "VOICE: Run!\nVOICE: Why?");
  });
  it("RTF and HTML to text", () => {
    assert.match(rtfToText("{\\rtf1\\ansi {\\b ANNA:} Hello\\par BEN: Hi}"), /ANNA: Hello\s*\n\s*BEN: Hi/);
    assert.equal(htmlToText("<p>ANNA: Hi &amp; bye</p><p>BEN: Ok</p>"), "ANNA: Hi & bye\nBEN: Ok");
  });
  it("plain text with an unknown extension is read; binary is rejected; .doc gets advice", async () => {
    assert.equal((await extractText("x.fountain", new TextEncoder().encode("ANNA: hi"))).text, "ANNA: hi");
    await assert.rejects(extractText("x.bin", new Uint8Array([0, 1, 2, 0, 0, 3, 0, 5])), /Can't read/);
    await assert.rejects(extractText("x.doc", new Uint8Array([1])), /docx/);
  });
  it("reads a real .docx", async () => {
    const JSZip = (await import("jszip")).default;
    const z = new JSZip();
    z.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
    z.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
    z.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>ANNA: You lied to me.</w:t></w:r></w:p><w:p><w:r><w:t>(She slaps him.)</w:t></w:r></w:p></w:body></w:document>`);
    const buf = await z.generateAsync({ type: "uint8array" });
    const r = await extractText("ep1.docx", buf);
    assert.equal(r.kind, "Word document"); assert.equal(r.text, "ANNA: You lied to me.\n\n(She slaps him.)");
  });
  it("reads a real .pdf", async () => {
    const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      null, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
    const stream = "BT /F1 12 Tf 20 150 Td (ANNA: Who are you?) Tj ET";
    objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    let pdf = "%PDF-1.4\n"; const offs: number[] = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    const r = await extractText("ep.pdf", new TextEncoder().encode(pdf));
    assert.equal(r.kind, "PDF"); assert.match(r.text, /ANNA: Who are you\?/);
  });
});

describe("Hindi and Hinglish checks", () => {
  const first = (t: string) => { const b = parseBeats(t); return evalRules(buildWindows(b)[0], b, true, false).hits.map((h) => h.name); };
  it("Hindi small-talk opening is a slow start", () => {
    const h = first("मीरा: नमस्ते रोहन, कैसे हो? रात को अच्छी नींद आई?");
    assert.ok(h.includes("Slow start")); assert.ok(h.includes("Small talk")); assert.ok(!h.includes("A question hangs in the air"));
  });
  it("Hindi slap opening is dramatic, not slow", () => {
    const h = first("(थप्पड़! पूरा दफ़्तर सन्न रह जाता है।)\nविक्रम: तुमने दो करोड़ चुराए?");
    assert.ok(h.includes("Something dramatic happens")); assert.ok(!h.includes("Slow start"));
  });
  it("Hinglish small talk is caught", () => {
    const h = first("MEERA: Good morning Rohan, kaise ho? Raat ko neend achhi aayi?");
    assert.ok(h.includes("Slow start")); assert.ok(h.includes("Small talk"));
  });
});

import { level, similarity, titleOf } from "../lib/similarity";
import { findSimilar } from "../lib/scripts";
describe("script similarity", () => {
  const edited = WEAK_SAMPLE.replace("Good morning, Rohan.", "Morning, Rohan!").replace("Jaipur", "Udaipur");
  const half = WEAK_SAMPLE.split("\n").slice(0, 10).join("\n") + "\nMEERA: Something else entirely now happens and the plot goes elsewhere fast.";
  it("light edit = same, half reused = similar, different = none", () => {
    assert.equal(level(similarity(WEAK_SAMPLE, edited)), "same");
    assert.equal(level(similarity(WEAK_SAMPLE, half)), "similar");
    assert.equal(level(similarity(WEAK_SAMPLE, STRONG_SAMPLE)), null);
  });
  it("works for Hindi text", () => {
    const a = "मीरा: नमस्ते रोहन, कैसे हो? रात को अच्छी नींद आई? आज मौसम बहुत अच्छा है।";
    assert.equal(level(similarity(a, a.replace("रोहन", "राहुल"))), "same");
  });
  it("findSimilar ranks matches and skips the current script", () => {
    const others = [
      { id: "a", title: "A", latest_version: 1, updated_at: "2026-12-10", text: STRONG_SAMPLE },
      { id: "b", title: "B", latest_version: 2, updated_at: "2026-12-10", text: WEAK_SAMPLE },
    ];
    const r = findSimilar(edited, others);
    assert.equal(r.length, 1); assert.equal(r[0].id, "b"); assert.equal(r[0].level, "same");
    assert.equal(findSimilar(edited, others, "b").length, 0);
  });
  it("titles come from the first spoken line", () => {
    assert.equal(titleOf("(Rain.)\nANNA: You lied to me."), "You lied to me.");
  });
});

describe("titles and separators", () => {
  it("are not scored as moments", () => {
    const b = parseBeats("The Toast (Corporate / Psychological)\n---\n(Glasses clink.)\nARJUN: To the man who made us all rich.\n***\nNEHA: To the man about to go to prison.");
    assert.deepEqual(b.map((x) => x.text), ["Glasses clink.", "To the man who made us all rich.", "To the man about to go to prison."]);
  });
});
