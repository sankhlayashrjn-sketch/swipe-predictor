import "./_env";
import { analyze } from "../lib/analyze";
import { rewriteLines } from "../lib/rewrite";
const HINDI_STRONG = `(थप्पड़! पूरा दफ़्तर सन्न रह जाता है।)
विक्रम: तुमने कंपनी से दो करोड़ चुराए, और सोचा किसी को पता नहीं चलेगा?
मीरा: मैंने कुछ नहीं चुराया! फ़ाइलें देखो!
विक्रम: सिक्योरिटी! इसे अभी बाहर निकालो।
रोहन: रुकिए सर! पैसे आपके लॉगिन से रात दो बजे भेजे गए थे।
(सब विक्रम की तरफ़ देखते हैं।)
विक्रम: ज़बान संभालो रोहन, वरना तुम्हारी नौकरी भी जाएगी।
मीरा: तुमने मुझे क्यों फँसाया?
(दरवाज़ा खुलता है। व्हीलचेयर पर एक बूढ़ा आदमी अंदर आता है।)
बूढ़ा आदमी: मुझे पहचाना, विक्रम?
मीरा: पापा?`;
const HINDI_WEAK = `(सुबह। ऑफ़िस की रसोई। मीरा चाय बना रही है।)
मीरा: नमस्ते रोहन, कैसे हो? रात को अच्छी नींद आई?
रोहन: हाँ, धन्यवाद। आज मौसम बहुत अच्छा है।
मीरा: मैं तुम्हें अपने बारे में थोड़ा बताना चाहती थी। मैं जयपुर में पली-बढ़ी, वहीं कॉमर्स पढ़ा और फिर पाँच साल पहले मुंबई आ गई।
रोहन: अच्छा है। मैं दो साल से मार्केटिंग में हूँ।
मीरा: शुक्रवार तक रिपोर्ट जमा करनी है, तो हमें आराम से प्लान बनाना चाहिए।
रोहन: ठीक है। मिलकर कर लेंगे।
मीरा: धन्यवाद रोहन। लंच पर मिलते हैं।`;
const HINGLISH_STRONG = `(SLAP. Poora office freeze ho jaata hai.)
VIKRAM: Tumne company se do crore churaye, aur socha kisi ko pata nahi chalega?
MEERA: Maine kuch nahi churaya! Files check karo!
VIKRAM: Security! Isse abhi bahar nikalo.
ROHAN: Ruko sir! Transfer aapke login se raat do baje hua tha.
VIKRAM: Zabaan sambhalo Rohan, warna tumhari job bhi jayegi.
MEERA: Tumne mujhe kyun phasaya?
(Darwaza khulta hai. Wheelchair pe ek budha aadmi andar aata hai.)
OLD MAN: Mujhe pehchana, Vikram?
MEERA: Papa?`;
const HINGLISH_WEAK = `(Office kitchen. Subah ka time. Meera chai bana rahi hai.)
MEERA: Good morning Rohan, kaise ho? Raat ko neend achhi aayi?
ROHAN: Haan yaar, thanks. Aaj mausam bahut achha hai na.
MEERA: Main tumhe apne baare mein thoda batana chahti thi. Main Jaipur mein badi hui, wahi commerce padha aur phir paanch saal pehle Mumbai aa gayi.
ROHAN: Achha hai. Main do saal se marketing mein hoon.
MEERA: Friday tak report submit karni hai, toh aaram se plan bana lete hain.
ROHAN: Theek hai, mil ke kar lenge.
MEERA: Thanks Rohan. Lunch pe milte hain.`;
(async () => {
  for (const [n, s, g] of [["Hindi weak", HINDI_WEAK, "Family drama"], ["Hindi strong", HINDI_STRONG, "Underdog comeback / hidden identity"], ["Hinglish weak", HINGLISH_WEAK, "Family drama"], ["Hinglish strong", HINGLISH_STRONG, "Underdog comeback / hidden identity"]] as const) {
    const t = Date.now();
    const r = await analyze(s, g, { skipCache: true });
    const firstRules = r.windows[0].score.rules.map((x) => x.name).join(", ") || "none";
    console.log(`${n.padEnd(16)} lang=${r.language} · ${r.duration}s · score ${r.retentionScore} · hook ${r.hookScore} · ending ${r.cliffhangerScore} · ${r.dropoffs.length} swipe moments · opening checks: ${firstRules} · ${((Date.now() - t) / 1000).toFixed(0)}s`);
    if (r.dropoffs[0]) console.log(`   reason: ${r.dropoffs[0].reason.slice(0, 140)}`);
    if (n.endsWith("weak") && r.dropoffs[0]) {
      const idx = [...new Set(r.dropoffs[0].windowIds.flatMap((id) => r.windows[id].beatIds).map((b) => r.beats[b].lineIndex))];
      const rw = await rewriteLines(s.split("\n"), idx, r.dropoffs[0].reason);
      console.log(`   rewrite: ${rw.newLines.join(" / ").slice(0, 160)}`);
    }
  }
})().catch((e) => console.error("FAIL", e.message));
