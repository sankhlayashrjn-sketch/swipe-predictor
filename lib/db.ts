import { neon } from "@neondatabase/serverless";

type Sql = ReturnType<typeof neon>;
let _sql: Sql | null = null;
let _ready: Promise<void> | null = null;

export function db(): Sql | null {
  if (!process.env.DATABASE_URL) return null;
  if (!_sql) _sql = neon(process.env.DATABASE_URL);
  return _sql;
}

export async function ensureSchema(): Promise<Sql | null> {
  const sql = db();
  if (!sql) return null;
  _ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS analyses (hash text PRIMARY KEY, genre text, result jsonb NOT NULL, created_at timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS patterns (id text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS backtest (id text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS scripts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner text NOT NULL, title text NOT NULL, genre text, latest_version int NOT NULL DEFAULT 1, latest_score int, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now())`;
    await sql`CREATE INDEX IF NOT EXISTS scripts_owner_idx ON scripts (owner, updated_at DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS script_versions (script_id uuid NOT NULL REFERENCES scripts(id) ON DELETE CASCADE, version int NOT NULL, text text NOT NULL, genre text, source text NOT NULL, score int, hook int, ending int, created_at timestamptz DEFAULT now(), PRIMARY KEY (script_id, version))`;
    await sql`CREATE TABLE IF NOT EXISTS library (id text PRIMARY KEY, genre text, data jsonb NOT NULL, updated_at timestamptz DEFAULT now())`;
  })().catch((e) => { _ready = null; throw e; });
  await _ready;
  return sql;
}

/** Never throws: DB is optional, the app falls back to /data JSON + memory. */
export async function safe<T>(fn: (sql: Sql) => Promise<T>): Promise<T | null> {
  try {
    const sql = await ensureSchema();
    return sql ? await fn(sql) : null;
  } catch (e) {
    console.error("[db]", (e as Error).message);
    return null;
  }
}
