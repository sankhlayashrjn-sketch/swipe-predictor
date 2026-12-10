import { ensureSchema } from "./db";
import { level, similarity, titleOf } from "./similarity";

export type Source = "new" | "edit" | "rewrite" | "auto-fix";
export type Similar = { id: string; title: string; similarity: number; level: "same" | "similar"; updatedAt: string; version: number };
export type Save = { owner: string; scriptId?: string | null; text: string; genre: string; score?: number; hook?: number; ending?: number; source: Source };

type Latest = { id: string; title: string; latest_version: number; updated_at: string; text: string };

async function latestFor(owner: string): Promise<Latest[]> {
  const sql = await ensureSchema(); if (!sql) return [];
  return (await sql`SELECT s.id, s.title, s.latest_version, s.updated_at, v.text FROM scripts s
    JOIN script_versions v ON v.script_id = s.id AND v.version = s.latest_version
    WHERE s.owner = ${owner} ORDER BY s.updated_at DESC LIMIT 200`) as Latest[];
}

export function findSimilar(text: string, others: Latest[], exclude?: string | null): Similar[] {
  return others.filter((o) => o.id !== exclude)
    .map((o) => ({ o, s: similarity(text, o.text) }))
    .filter((x) => level(x.s))
    .sort((a, b) => b.s - a.s).slice(0, 3)
    .map(({ o, s }) => ({ id: o.id, title: o.title, similarity: +s.toFixed(2), level: level(s)!, updatedAt: o.updated_at, version: o.latest_version }));
}

/** Save a script (new, or a new version of an existing one) and say which earlier scripts it resembles. */
export async function saveScript(x: Save): Promise<{ saved: boolean; scriptId?: string; version?: number; isNew?: boolean; similar: Similar[] }> {
  const sql = await ensureSchema();
  if (!sql) return { saved: false, similar: [] };
  const mine = await latestFor(x.owner);
  let current = x.scriptId ? mine.find((m) => m.id === x.scriptId) : undefined;
  // A manual edit that rewrote most of the script is treated as a new script.
  if (current && x.source === "edit" && similarity(x.text, current.text) < 0.25) current = undefined;

  if (current) {
    if (current.text === x.text) {
      await sql`UPDATE script_versions SET score = ${x.score ?? null}, hook = ${x.hook ?? null}, ending = ${x.ending ?? null}, genre = ${x.genre} WHERE script_id = ${current.id} AND version = ${current.latest_version}`;
      await sql`UPDATE scripts SET latest_score = ${x.score ?? null}, genre = ${x.genre}, updated_at = now() WHERE id = ${current.id}`;
      return { saved: true, scriptId: current.id, version: current.latest_version, isNew: false, similar: [] };
    }
    const v = current.latest_version + 1;
    await sql`INSERT INTO script_versions (script_id, version, text, genre, source, score, hook, ending) VALUES (${current.id}, ${v}, ${x.text}, ${x.genre}, ${x.source}, ${x.score ?? null}, ${x.hook ?? null}, ${x.ending ?? null})`;
    await sql`UPDATE scripts SET latest_version = ${v}, latest_score = ${x.score ?? null}, genre = ${x.genre}, title = ${titleOf(x.text)}, updated_at = now() WHERE id = ${current.id}`;
    return { saved: true, scriptId: current.id, version: v, isNew: false, similar: [] };
  }

  const similar = findSimilar(x.text, mine);
  const rows = (await sql`INSERT INTO scripts (owner, title, genre, latest_score) VALUES (${x.owner}, ${titleOf(x.text)}, ${x.genre}, ${x.score ?? null}) RETURNING id`) as { id: string }[];
  const id = rows[0].id;
  await sql`INSERT INTO script_versions (script_id, version, text, genre, source, score, hook, ending) VALUES (${id}, 1, ${x.text}, ${x.genre}, 'new', ${x.score ?? null}, ${x.hook ?? null}, ${x.ending ?? null})`;
  return { saved: true, scriptId: id, version: 1, isNew: true, similar };
}

export async function listScripts(owner: string) {
  const sql = await ensureSchema(); if (!sql) return null;
  return sql`SELECT id, title, genre, latest_version, latest_score, created_at, updated_at FROM scripts WHERE owner = ${owner} ORDER BY updated_at DESC LIMIT 200`;
}

export async function getScript(owner: string, id: string) {
  const sql = await ensureSchema(); if (!sql) return null;
  const s = (await sql`SELECT id, title, genre, latest_version, latest_score, created_at, updated_at FROM scripts WHERE id = ${id} AND owner = ${owner}`) as Record<string, unknown>[];
  if (!s.length) return null;
  const versions = await sql`SELECT version, text, genre, source, score, hook, ending, created_at FROM script_versions WHERE script_id = ${id} ORDER BY version DESC`;
  return { ...s[0], versions };
}

export async function deleteScript(owner: string, id: string) {
  const sql = await ensureSchema(); if (!sql) return false;
  const r = (await sql`DELETE FROM scripts WHERE id = ${id} AND owner = ${owner} RETURNING id`) as unknown[];
  return r.length > 0;
}
