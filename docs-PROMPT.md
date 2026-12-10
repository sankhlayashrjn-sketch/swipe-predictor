# Build prompt for Claude Code — "Swipe Predictor" (Mesa GTM Buildathon, Magicroll Quest 2)

You are building a working web app in a hackathon. We demo live at 4:15 PM IST. Ship a working core first, commit and deploy, then add extras. Everything must use FREE tiers only.

## 1. What the product does (the problem)

Micro-dramas are 1–2 minute vertical episodes: a hook in the first 3 seconds, a cliffhanger at the end. Creators only learn where viewers swiped away AFTER filming and publishing. Our tool reads an episode SCRIPT (before filming) and:

1. Builds a timeline of the episode (estimated seconds).
2. Scores every moment 0–100 for attention, and shows it as a colour heatmap.
3. Marks the likely drop-off points with a timestamp and a plain-English reason.
4. Gives a Hook Score (first 3 s), Cliffhanger Score (last 5 s), Retention Score, and an Unlock Prediction (will viewers pay for the next episode).
5. Rewrites the weak moments, re-scores them, and shows before vs after.

Every score must be explained, and grounded in patterns from REAL viewer data (our reference library, see section 3). The app must always say: "Scores are predictions, not real audience data for this script."

## 2. Stack (all free)

- Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui components, Recharts (or Tremor) for charts.
- Database: Neon Postgres via `@neondatabase/serverless` (+ Drizzle ORM if you want). Connection string in `DATABASE_URL`.
- AI: Google Gemini API, free tier, via the official `@google/genai` SDK. Model ID comes from env `GEMINI_MODEL` (use the current free Flash model listed in Google AI Studio — do not hardcode an old model name). Fallback on 429/5xx: Groq API (OpenAI-compatible, `https://api.groq.com/openai/v1`) with a free Llama model from env `GROQ_MODEL`.
- YouTube Data API v3 (key in `YOUTUBE_API_KEY`), used only server-side, only to refresh video title/views/length for the library page.
- Deploy: GitHub repo → Vercel (Hobby). All keys as Vercel Environment Variables. Never commit keys; add `.env.local` to `.gitignore` and ship `.env.example`.

Environment variables:
```
GEMINI_API_KEY=
GEMINI_MODEL=
GROQ_API_KEY=
GROQ_MODEL=
YOUTUBE_API_KEY=
DATABASE_URL=
```

## 3. The data we already collected (in this repo's /data folder)

- `data/reference_library.json`: 28 real micro-drama / short-drama videos from blue-tick YouTube studio channels (ReelShort, DramaWave, DramatizeMe, iDrama), 7 genres × 4 videos. For each video: id, url, genre, title, channel, viewCount, lengthSeconds, bucketSec, `heatmap` (100 points: `{startSec, intensity 0–1}` from YouTube's public "Most Replayed" graph), `top3Peaks`, `top3Dips`.
- `data/transcripts/<videoId>.json`: timestamped transcripts made with `extract_video.js` (fields: `transcript: [{t: seconds, text}]`, plus the same heatmap). Some may be missing; handle that.
- `data/genre_research.md`: why these genres (sources: Meta–Ormax India micro-drama study 2026, Pocket FM Playback 2024, Kuku TV, Sensor Tower). Show this on the About page.

Important truths about the data (show these honestly in the app):
- "Most Replayed" = where viewers REWATCH, normalised 0–1 per video. It is an attention proxy, not a true retention curve.
- The first 1–2 buckets are almost always high (autoplay/intro). Ignore them when finding peaks/dips.
- In multi-episode compilations, sharp periodic spikes often sit at episode boundaries (viewers skipping ahead). Flag a spike as "likely navigation" when it is a single-bucket spike with near-zero neighbours on both sides.
- Bucket size is 4–17 s, so we predict in ~5-second windows, never claim exact-second precision.

## 4. Pattern mining (run once, store in Neon)

Script `scripts/build-patterns.ts` (runnable with `npx tsx`):
1. For each video with a transcript: find peaks (top 15% intensity) and dips (bottom 15%), excluding the first 2 and last 2 buckets and "likely navigation" spikes. For each, take the transcript text in that bucket ±1 bucket.
2. Send all peak/dip snippets (grouped by genre) to Gemini once, asking it to write 8–12 general patterns. JSON schema per pattern:
   `{ id: "P1", name, description, effect: "peak"|"dip", genres: string[], evidence: [{videoId, atSec, snippet}], seenIn: number, outOf: number }`
3. Validate in code: every evidence item must exist in the data; recompute `seenIn` yourself. Drop patterns with fewer than 2 evidence videos.
4. Save to Neon table `patterns` and to `data/patterns.json` (committed, so the app works even if the DB is down).
5. HOLDOUT: build patterns from a TRAIN set only (about 70% of transcribed videos, fixed split saved in `data/split.json`). The TEST set is used only by the Proof page.

## 5. The live analyzer (main page `/`)

Input: script textarea (dialogue like `NAME: line`, actions in `( )` or `[ ]`), genre dropdown (the library genres + "Other"), language auto-detected. Buttons: "Load weak sample", "Load strong sample" (write two ORIGINAL ~90-second scripts yourself; no copied dialogue from real shows).

Pipeline (server route `/api/analyze`):
1. Parse (plain code, no AI): split into beats. Duration: dialogue = words ÷ 2.5 s + 0.3 s per line; action/direction = 2 s (or longer if it says pause/silence). Group into windows of ~5 s. If the script format is messy, do ONE cheap AI pass to normalise it first.
2. Features per window (plain code): words/sec, seconds since last conflict/reveal/question, is-exposition (long explanation, no new information), dialogue vs action ratio.
3. Score (ONE Gemini call for the whole script, temperature 0, JSON schema output): for every window return `hook, conflict, curiosity, emotion, pace, clarity` (0–100), `overall` (0–100), `reason` (must quote words from that window), `patternIds` (from our patterns list only). Give the model rubric anchors (what 20, 50 and 90 mean) to avoid everything scoring 60–80. In code: drop any patternId not in our list; if a window has none, mark "no library evidence".
4. Derived (plain code): Hook Score = overall of 0–3 s; Cliffhanger Score = last 5 s; Retention Score = time-weighted mean minus 5 per drop-off; Drop-off = window with overall < 50, or a fall of ≥ 20 vs previous window; merge neighbours; keep top 3. Unlock Prediction = "Likely / Maybe / Unlikely" from Cliffhanger and Retention thresholds — label it a heuristic.
5. Evidence line per drop-off: "Similar moments dipped in X of Y reference videos (genre)", from the pattern's `seenIn/outOf`.
6. Cache results in Neon by SHA-256 of (script + genre) so re-runs are instant and identical. Do NOT store the raw script text; store only the hash, genre, scores, and timestamps (scripts are private).

Output UI:
- Four score cards (Retention, Hook, Cliffhanger, Unlock).
- Horizontal timeline heatmap (red → green) of windows; hover shows time range, scores, reason, pattern names.
- Line chart of overall score over time with drop-offs marked.
- Drop-off list: timestamp, reason, evidence line, linked reference video(s) (open YouTube at that second: `&t=<sec>s`).
- Permanent banner: "Predictions, not real audience data."

## 6. Fix & re-score (`/api/fix`)

For each top drop-off, one Gemini call: rewrite only that window. Rules: keep the plot and characters, similar length, original dialogue only, no harmful stereotypes, no explicit content, no glorified violence. Splice the rewrite into the script, re-run the FULL analysis, show before/after: old vs new text side by side and old vs new scores. If the score does not improve, say so honestly.

## 7. Proof page (`/proof`) — this is our differentiator, build it

Backtest on the TEST split videos only (never used for pattern mining):
1. Turn each test video's transcript into a script (use real timestamps instead of estimated timing).
2. Run the same scorer.
3. Compare with the real heatmap: real dips = bottom 20% buckets (excluding first/last 2 and navigation spikes). A real dip is "caught" if a predicted drop-off is within ±1 bucket.
4. Report: dips caught / total real dips, Spearman correlation between predicted overall score and real intensity, and a per-video chart overlaying predicted vs real. Also report a naive baseline (e.g. "predict dips at evenly spaced points") so the number means something.
5. Precompute with `scripts/run-backtest.ts`, store results in Neon + `data/backtest.json`, and render from that (don't call the AI on page load).

## 8. Library page (`/library`) and About page (`/about`)

- Library: genres → videos → mini heatmap, views, channel, link. Refresh views via YouTube Data API (`videos.list`, part=snippet,statistics,contentDetails; batch up to 50 IDs; 1 quota unit). Cache for 24 h.
- About: data sources and their limits (section 3), genre research, "scores are predictions", privacy (scripts not stored, no commenter data collected).

## 9. Power-ups (only after everything above works)

1. A/B test two openings → pick the stronger hook.
2. Paste several episodes → name the weakest one.
3. Hindi / Hinglish scripts (note that the 2.5 words/sec estimate may differ).

## 10. Reliability

- Gemini free tier has low rate limits: one call per analysis, retries with exponential backoff, Groq fallback, cached results.
- Validate all AI JSON with zod; on failure retry once, then show a friendly error.
- Every API route has a 60 s timeout guard; set `maxDuration` within Vercel Hobby limits.
- Seed Neon with `scripts/seed.ts` (library, patterns, backtest). The app must still render from `/data/*.json` if `DATABASE_URL` is missing.

## 11. Order of work (commit + deploy after each)

1. Parser + timeline + scorer + score cards + heatmap on `/` (works end to end) → deploy.
2. Pattern mining + evidence lines.
3. Fix & re-score with before/after.
4. Proof page with backtest numbers.
5. Library + About pages.
6. Power-ups.

## 11b. If transcripts are missing (important for the demo)

- If `data/transcripts/` has fewer than 6 files, still ship everything: build patterns from the videos that do have transcripts, and mark patterns with fewer than 2 evidence videos as "early signal".
- If there are 0 transcripts, ship 3–5 hand-written starter patterns in `data/patterns.json` with `seenIn: 0` and the label "general best practice, not yet backed by our data", and make the Proof page show "Backtest pending: transcripts not loaded yet" instead of crashing.
- The genre dropdown uses only genres that exist in `data/reference_library.json`; anything else is "Other" with no genre-specific evidence lines.

## 12. Acceptance checks before calling it done

- `npm run build` passes; Vercel deploy URL works.
- Weak sample gets a clearly lower Retention Score than strong sample (at least 15 points lower).
- Every drop-off shows a reason quoting the script, and an evidence line or "no library evidence".
- Same script twice → identical result (cache).
- No API key appears in the client bundle or in Git history.
- `/proof` shows the caught-dips number and the baseline.
