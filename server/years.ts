/* Original release years from MusicBrainz. It allows about one request per second,
   so lookups wait in one queue and every answer is cached. */
import { songKey } from '../src/lib/songKey.ts';
import type { Db } from './db.ts';

export interface Query {
  t: string;
  a: string;
}

interface Recording {
  score?: number;
  title?: string;
  'first-release-date'?: string;
  'artist-credit'?: { name?: string; artist?: { name?: string } }[];
}

/** Drops "- Remastered 2011", "(feat. X)" and similar additions from a title. */
export const cleanTitle = (t: string) =>
  t
    .replace(/\s[-–—]\s.*(remaster|version|edit|mix|mono|stereo|live|from |soundtrack|anniversary).*$/i, '')
    .replace(/\s*[([][^)\]]*(remaster|feat\.|ft\.|with |version|edit|mono|stereo|from |soundtrack|anniversary)[^)\]]*[)\]]/gi, '')
    .trim();

export const mainArtist = (a: string) => a.split(/\s+(?:feat\.|ft\.|featuring)\s+|[,;]/i)[0].trim();

const norm = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');

/** The earliest release among the recordings that really are this song by this artist. */
export function earliestYear(q: Query, recordings: Recording[]): number | null {
  const title = norm(cleanTitle(q.t));
  const artist = norm(mainArtist(q.a));
  let best: number | null = null;
  for (const r of recordings) {
    if ((r.score ?? 0) < 85 || norm(cleanTitle(r.title || '')) !== title) continue;
    const byArtist = r['artist-credit']?.some((c) => {
      const n = norm(c.artist?.name || c.name || '');
      return n && (n.includes(artist) || artist.includes(n));
    });
    const year = Number(r['first-release-date']?.slice(0, 4));
    if (byArtist && year >= 1900 && (best === null || year < best)) best = year;
  }
  return best;
}

const quote = (s: string) => '"' + s.replace(/["\\]/g, ' ') + '"';

export async function searchMusicBrainz(q: Query, agent: string): Promise<number | null> {
  const query = `recording:${quote(cleanTitle(q.t))} AND artist:${quote(mainArtist(q.a))}`;
  const res = await fetch('https://musicbrainz.org/ws/2/recording?fmt=json&limit=100&query=' + encodeURIComponent(query), {
    headers: { 'User-Agent': agent, Accept: 'application/json' },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error('MusicBrainz ' + res.status);
  const body = (await res.json()) as { recordings?: Recording[] };
  return earliestYear(q, body.recordings || []);
}

export function createYearQueue(db: Db, search: (q: Query) => Promise<number | null>, pause = 1100) {
  const waiting = new Map<string, Query>();
  const failures = new Map<string, number>();
  let running = false;
  const TRIES = 10;

  async function work() {
    running = true;
    for (const [key, q] of waiting) {
      try {
        db.saveLookup(key, await search(q));
        waiting.delete(key);
      } catch (e) {
        console.warn('year lookup failed:', (e as Error).message);
        const n = (failures.get(key) || 0) + 1;
        failures.set(key, n);
        waiting.delete(key);
        /* try again at the end of the queue, then give up until someone asks again */
        if (n < TRIES) waiting.set(key, q);
        /* it answers 503 when busy, so back off */
        await new Promise((r) => setTimeout(r, pause * 3));
      }
      await new Promise((r) => setTimeout(r, pause));
    }
    running = false;
  }

  return function ask(songs: Query[]) {
    const out = songs.map((q) => {
      const key = songKey(q);
      const hit = db.lookup(key);
      if (hit) return { key, year: hit.year, pending: false };
      if ((failures.get(key) || 0) >= TRIES) {
        failures.delete(key);
        return { key, year: null, pending: false };
      }
      if (waiting.size < 5000) waiting.set(key, { t: q.t, a: q.a });
      return { key, year: null, pending: true };
    });
    if (!running && waiting.size) void work();
    return out;
  };
}
