import type { Deck, DeckSource, Song, State } from '../types';
import { songKey } from './songKey';

const FIX_KEY = 'hitster-wrapped-yearfix-v1';
const OWN_KEY = 'hitster-wrapped-own-v1';

export function loadFix(): Record<string, number | null> {
  try {
    return JSON.parse(localStorage.getItem(FIX_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

const pending = new Map<string, ReturnType<typeof setTimeout>>();

/** Stores a year correction here and, once typing has paused, on the server. */
export function saveFix(s: Song) {
  const key = songKey(s);
  const year = s.y;
  try {
    const f = loadFix();
    f[key] = year;
    localStorage.setItem(FIX_KEY, JSON.stringify(f));
  } catch {
    /* storage unavailable: the correction lasts until reload */
  }
  clearTimeout(pending.get(key));
  pending.set(
    key,
    setTimeout(() => {
      fetch('/api/fixes', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, year }) }).catch(() => {});
    }, 800),
  );
}

/** Takes over corrections made on other devices. */
export function mergeFixes(fixes: Record<string, number | null>) {
  try {
    localStorage.setItem(FIX_KEY, JSON.stringify({ ...loadFix(), ...fixes }));
  } catch {
    /* storage unavailable */
  }
}

export function withFix(list: Song[]): Song[] {
  const f = loadFix();
  return list.map((s) => {
    const k = songKey(s);
    return { ...s, y: k in f ? f[k] : s.y };
  });
}

export function loadOwn(): { name: string; on?: boolean; from?: DeckSource; songs: Song[] }[] {
  try {
    const a = JSON.parse(localStorage.getItem(OWN_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

export function saveOwn(decks: Deck[]) {
  try {
    const own = decks.filter((d) => d.own && !d.local).map((d) => ({ name: d.name, on: d.on, from: d.from, songs: d.songs }));
    localStorage.setItem(OWN_KEY, JSON.stringify(own));
  } catch {
    /* storage unavailable or full */
  }
}

const SETTINGS_KEY = 'songstar-settings-v1';
const SETTINGS = ['roster', 'charNames', 'mode', 'play', 'src', 'startAt', 'sfx', 'revealMusic', 'fx', 'chips0', 'target', 'drawOrder', 'songPick'] as const;

/* Setup choices survive a reload, which the Spotify login needs. */
export function saveSettings(S: State) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(SETTINGS.map((k) => [k, S[k]]))));
  } catch {
    /* storage unavailable */
  }
}

export function loadSettings(): Partial<State> {
  try {
    const o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return Object.fromEntries(SETTINGS.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  } catch {
    return {};
  }
}
