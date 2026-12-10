import "./_env";
import { readFileSync } from "fs";
import { ensureSchema } from "../lib/db";
import { VIDEOS } from "../lib/library";

async function main() {
  const sql = await ensureSchema();
  if (!sql) { console.log("DATABASE_URL not set — the app runs from /data/*.json."); return; }
  for (const v of VIDEOS) await sql`INSERT INTO library (id, genre, data) VALUES (${v.id}, ${v.genre}, ${JSON.stringify(v)}::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
  const pats = JSON.parse(readFileSync("data/patterns.json", "utf8")).patterns;
  for (const p of pats) await sql`INSERT INTO patterns (id, data) VALUES (${p.id}, ${JSON.stringify(p)}::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
  const bt = JSON.parse(readFileSync("data/backtest.json", "utf8"));
  await sql`INSERT INTO backtest (id, data) VALUES ('latest', ${JSON.stringify(bt)}::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
  console.log(`seeded ${VIDEOS.length} videos, ${pats.length} patterns, backtest=${bt.status}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
