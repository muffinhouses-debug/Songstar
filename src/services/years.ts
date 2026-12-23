/* Compares release years with MusicBrainz: streaming services often give the year of a remaster or compilation. */
import { songKey } from '../lib/songKey';
import { loadFix, saveOwn } from '../lib/storage';
import { S, emit } from '../store';
import type { Song } from '../types';

export const yearStatus = { open: 0, error: false };

interface Answer {
  key: string;
  year: number | null;
  pending: boolean;
}

export function applyYear(s: Song, found: number | null, fixes: Record<string, number | null>) {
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function checkYears(songs: Song[]) {
  let todo = songs.slice(0, 1000);
  yearStatus.open += todo.length;
  yearStatus.error = false;
  emit();
  while (todo.length) {
    let results: Answer[];
    try {
      const res = await fetch('/api/years', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ songs: todo.map((s) => ({ t: s.t, a: s.a })) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      results = (await res.json()).results;
    } catch {
      yearStatus.error = true;
      break;
    }
    const fixes = loadFix();
    const rest: Song[] = [];
    todo.forEach((s, i) => {
      if (results[i].pending) rest.push(s);
      else applyYear(s, results[i].year, fixes);
    });
    yearStatus.open -= todo.length - rest.length;
    todo = rest;
    saveOwn(S.decks);
    emit();
    if (todo.length) await sleep(3000);
  }
  yearStatus.open -= todo.length;
  emit();
}
