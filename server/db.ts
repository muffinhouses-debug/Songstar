import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface Cached {
  year: number | null;
}

export function openDb(dir: string) {
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(join(dir, 'songstar.db'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS fixes (key TEXT PRIMARY KEY, year INTEGER);
    CREATE TABLE IF NOT EXISTS lookups (key TEXT PRIMARY KEY, year INTEGER, at INTEGER NOT NULL);
  `);
  const allFixes = db.prepare('SELECT key, year FROM fixes');
  const putFix = db.prepare('INSERT INTO fixes (key, year) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET year = excluded.year');
  const getLookup = db.prepare('SELECT year, at FROM lookups WHERE key = ?');
  const putLookup = db.prepare('INSERT OR REPLACE INTO lookups (key, year, at) VALUES (?, ?, ?)');
  const MISS_TTL = 7 * 24 * 3600_000;
  return {
    fixes: () => Object.fromEntries(allFixes.all().map((r) => [r.key as string, r.year as number | null])),
    setFix: (key: string, year: number | null) => void putFix.run(key, year),
    lookup(key: string): Cached | null {
      const r = getLookup.get(key) as { year: number | null; at: number } | undefined;
      if (!r || (r.year === null && Date.now() - r.at > MISS_TTL)) return null;
      return { year: r.year };
    },
    saveLookup: (key: string, year: number | null) => void putLookup.run(key, year, Date.now()),
  };
}
export type Db = ReturnType<typeof openDb>;
