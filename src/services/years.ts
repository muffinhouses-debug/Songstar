/* Compares release years with MusicBrainz: streaming services often give the year of a remaster or compilation. */
import { songKey } from '../lib/songKey';
import { keep } from '../live/keep';
import { loadFix, saveOwn } from '../lib/storage';
import { S, emit } from '../store';
import type { Deck, PoolSong, Song } from '../types';

export const yearStatus = keep('year-status', () => ({ open: 0, error: false }));

interface Answer {
  key: string;
  year: number | null;
  pending: boolean;
  /** MusicBrainz could not be reached for this song. */
  failed?: boolean;
}

export function applyYear(s: Song, found: number | null, fixes: Record<string, number | null>) {
  s.mb = found;
  if (s.y0 === undefined) s.y0 = s.y;
  const fix = fixes[songKey(s)];
  if (fix !== undefined) {
    s.y = fix;
    s.check = false;
    return;
  }
  /* a later MusicBrainz date than the service's is usually a gap in their data */
  s.y = found !== null && (s.y0 === null || found < s.y0) ? found : s.y0;
  s.check = found === null || s.y0 === null || Math.abs(found - s.y0) > 1;
}

/** Passes years found during a game on to it. Songs that have been face up keep theirs and only show that it is in doubt. */
export function updatePool(found: Map<string, number | null>, fixes: Record<string, number | null>) {
  const hidden = new Set(S.deck);
  if (S.mystery !== null && S.phase !== 'reveal' && !S.flipped) hidden.add(S.mystery);
  let changed = false;
  const pool = S.pool.map((old, id): PoolSong => {
    const year = found.get(songKey(old));
    if (year === undefined || old.mb !== undefined) return old;
    changed = true;
    const s: Song = { ...old };
    applyYear(s, year, fixes);
    return { ...old, ...s, y: (hidden.has(id) && s.y) || old.y };
  });
  if (changed) S.pool = pool;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* The server drops what this tab asked for earlier. The id survives a reload, so that works there too. */
function clientId() {
  const KEY = 'songstar-client';
  const fresh = Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    const id = sessionStorage.getItem(KEY) || fresh;
    sessionStorage.setItem(KEY, id);
    return id;
  } catch {
    return fresh;
  }
}
const client = clientId();

async function ask(songs: Song[]): Promise<Answer[]> {
  const res = await fetch('/api/years', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client, songs: songs.map((s) => ({ t: s.t, a: s.a })) }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()).results;
}

/* playlists are checked on their own, local files and built-in decks only on request */
const requested = keep('year-requests', () => new WeakSet<Deck>());
const wanted = (d: Deck) => d.on && ((d.own && !d.local) || requested.has(d));

const M = keep('years', () => ({
  current: 0,
  /** The server may still be looking up songs for this tab. */
  busy: false,
}));

/** Checks the selected playlists in the background. Call it whenever the selection changed: it replaces the previous run. */
export async function syncYears() {
  const run = ++M.current;
  const gaveUp = new Set<string>();
  let errors = 0;
  yearStatus.error = false;
  for (;;) {
    const open = S.decks.filter(wanted).flatMap((d) => d.songs)
      .filter((s) => s.mb === undefined && s.t.length + s.a.length < 500 && !gaveUp.has(songKey(s)));
    yearStatus.open = open.length;
    emit();
    if (!open.length && !M.busy) return;
    const batch = open.slice(0, 1000);
    let results: Answer[];
    try {
      M.busy = true;
      /* an empty list tells the server to stop */
      results = await ask(batch);
    } catch {
      if (run !== M.current) return;
      if (++errors >= 5) {
        yearStatus.open = 0;
        yearStatus.error = open.length > 0;
        emit();
        return;
      }
      await sleep(errors * 3000);
      if (run !== M.current) return;
      continue;
    }
    if (run !== M.current) return;
    errors = 0;
    const fixes = loadFix();
    const found = new Map<string, number | null>();
    batch.forEach((s, i) => {
      const { year, pending, failed } = results[i];
      if (pending) return;
      applyYear(s, year, fixes);
      if (failed) {
        delete s.mb;
        gaveUp.add(songKey(s));
      } else found.set(songKey(s), year);
    });
    if (found.size) updatePool(found, fixes);
    M.busy = results.some((r) => r.pending);
    if (results.some((r) => !r.pending)) saveOwn(S.decks);
    if (M.busy) {
      yearStatus.open = open.filter((s) => s.mb === undefined && !gaveUp.has(songKey(s))).length;
      emit();
      await sleep(3000);
      if (run !== M.current) return;
    }
  }
}

/** Asks again for every song in the selected decks. */
export function recheckYears() {
  for (const d of S.decks.filter((d) => d.on)) {
    requested.add(d);
    d.songs.forEach((s) => delete s.mb);
  }
  return syncYears();
}

/** Takes over years already found for the same songs in any loaded playlist. */
export function withKnownYears(songs: Song[]) {
  const known = new Map(S.decks.flatMap((d) => d.songs).filter((s) => s.mb != null).map((s) => [songKey(s), s.mb!]));
  const fixes = loadFix();
  for (const s of songs) {
    const year = known.get(songKey(s));
    if (year !== undefined) applyYear(s, year, fixes);
  }
  return songs;
}
