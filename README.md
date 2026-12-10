# Swipe Predictor (Mesa GTM Buildathon · Magicroll Quest 2)

Reads a micro-drama episode script before filming, builds a timeline, scores every ~5 s window for attention, marks likely drop-offs, and rewrites weak moments. **Scores are predictions, not real audience data for this script.**

## Run
```
cp .env.example .env.local   # fill in keys (never commit)
npm install
npm run dev
```
Env: `GEMINI_API_KEY`, `GEMINI_MODEL` (current free Flash model from Google AI Studio), `GROQ_API_KEY`, `GROQ_MODEL`, `YOUTUBE_API_KEY`, `DATABASE_URL` (Neon). Without `DATABASE_URL` the app runs from `data/*.json` + in-memory cache.

## Scripts
- `npx tsx scripts/seed.ts` — create Neon tables, load library/patterns/backtest.
- `npx tsx scripts/build-patterns.ts` — mine patterns from TRAIN transcripts (`data/split.json`).
- `npx tsx scripts/run-backtest.ts` — score TEST videos, write `data/backtest.json` for `/proof`.

## Data status
`data/transcripts/` is empty in this build, so `data/patterns.json` holds 5 hand-written starter patterns labelled "general best practice, not yet backed by our data" and `/proof` shows "Backtest pending". Add transcripts from `tools/extract_video.js` and re-run the two scripts above.
