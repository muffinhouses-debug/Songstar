/* Saves every game on the server. What the server has not confirmed yet waits in this browser,
   so nothing is lost without a connection. */
import { keep } from '../live/keep';
import { nameKey, people } from '../lib/people';
import { gameRecord, summary } from '../lib/record';
import { songKey } from '../lib/songKey';
import { S, emit } from '../store';
import type { GameRecord, GameSummary } from '../types';

const PREFIX = 'songstar-history-';
/* shared with later versions of the page (see live/keep.ts) */
const games = keep('history-games', () => new Map<string, GameSummary>());
const unsent = keep('history-unsent', () => new Map<string, GameRecord>());
const M = keep('history', () => ({ sending: false }));

/** All saved games, the latest first. */
export const history = () => [...games.values()].sort((a, b) => b.start - a.start);

/** Names typed in since the page was loaded; stepping through the names must not lose them. */
const typed = keep('history-names', () => new Set<string>());
export const rememberName = (name: string) => void (name.trim() && typed.add(name.trim()));

/** Names from earlier games that nobody else has right now, in alphabetical order. */
export function freeNames(player: number) {
  const taken = new Set(S.roster.filter((_, i) => i !== player).map((r) => nameKey(r.name)));
  const names = new Map([...typed, ...people(history()).map((p) => p.name)].map((n) => [nameKey(n), n]));
  return [...names].filter(([k]) => !taken.has(k)).map(([, n]) => n).sort((a, b) => a.localeCompare(b, 'de'));
}

function list(g: GameSummary) {
  if ((games.get(g.id)?.saved ?? 0) <= g.saved) games.set(g.id, g);
}

function note(g: GameRecord) {
  list(summary(g));
  g.log.forEach((e) => S.played.add(songKey(g.songs[e.song])));
}

/** Saves the current state of the running game; called whenever its result changed. */
export function recordGame() {
  const g = gameRecord(S);
  if (!g) return;
  note(g);
  unsent.set(g.id, g);
  try {
    localStorage.setItem(PREFIX + g.id, JSON.stringify(g));
  } catch {
    /* storage unavailable or full: it is still sent from memory */
  }
  void send();
}

async function send() {
  if (M.sending) return;
  M.sending = true;
  const refused = new Set<string>();
  try {
    for (;;) {
      const g = [...unsent.values()].find((x) => !refused.has(x.id));
      if (!g) return;
      const res = await fetch('/api/games/' + g.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g) });
      if (res.status === 400 || res.status === 413) refused.add(g.id);
      else if (!res.ok) return;
      else if (unsent.get(g.id) === g) {
        unsent.delete(g.id);
        try {
          localStorage.removeItem(PREFIX + g.id);
        } catch {
          /* storage unavailable */
        }
      }
    }
  } catch {
    /* offline: the next song, the next visit or being online again tries once more */
  } finally {
    M.sending = false;
  }
}

function loadUnsent() {
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))) {
      const g = JSON.parse(localStorage.getItem(key)!) as GameRecord;
      if (unsent.has(g.id)) continue;
      unsent.set(g.id, g);
      note(g);
    }
  } catch {
    /* storage unavailable */
  }
}

/** Every version of the page does this for itself, so an update from one without a history fills it too. */
export async function loadHistory(signal: AbortSignal) {
  loadUnsent();
  emit();
  window.addEventListener('online', () => void send(), { signal });
  try {
    const res = await fetch('/api/games');
    if (res.ok) {
      const saved: { games: GameSummary[]; played: string[] } = await res.json();
      saved.games.forEach(list);
      saved.played.forEach((k) => S.played.add(k));
      emit();
    }
  } catch {
    /* no backend */
  }
  void send();
}
