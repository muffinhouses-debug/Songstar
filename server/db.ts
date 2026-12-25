import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { songKey } from '../src/lib/songKey.ts';
import type { GameRecord, GameSummary } from '../src/types.ts';

export interface Cached {
  year: number | null;
}

export function openDb(dir: string) {
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(join(dir, 'songstar.db'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS fixes (key TEXT PRIMARY KEY, year INTEGER);
    CREATE TABLE IF NOT EXISTS lookups (key TEXT PRIMARY KEY, year INTEGER, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, start INTEGER NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS played (key TEXT NOT NULL, game TEXT NOT NULL, PRIMARY KEY (key, game)) WITHOUT ROWID;
  `);
  const allFixes = db.prepare('SELECT key, year FROM fixes');
  const putFix = db.prepare('INSERT INTO fixes (key, year) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET year = excluded.year');
  const getLookup = db.prepare('SELECT year, at FROM lookups WHERE key = ?');
  const putLookup = db.prepare('INSERT OR REPLACE INTO lookups (key, year, at) VALUES (?, ?, ?)');
  const listGames = db.prepare("SELECT json_remove(data, '$.songs', '$.log') AS data FROM games ORDER BY start DESC");
  const listPlayed = db.prepare('SELECT DISTINCT key FROM played');
  const putGame = db.prepare(`INSERT INTO games (id, start, saved, data) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET saved = excluded.saved, data = excluded.data WHERE excluded.saved >= games.saved`);
  const putPlayed = db.prepare('INSERT OR IGNORE INTO played (key, game) VALUES (?, ?)');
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
    games: () => ({
      games: listGames.all().map((r) => JSON.parse(r.data as string) as GameSummary),
      played: listPlayed.all().map((r) => r.key as string),
    }),
    saveGame(g: GameRecord) {
      db.exec('BEGIN');
      try {
        putGame.run(g.id, g.start, g.saved, JSON.stringify(g));
        for (const e of g.log) putPlayed.run(songKey(g.songs[e.song]), g.id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
export type Db = ReturnType<typeof openDb>;
