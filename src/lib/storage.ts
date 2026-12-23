import type { Deck, Song } from '../types';

const FIX_KEY = 'hitster-wrapped-yearfix-v1';
const OWN_KEY = 'hitster-wrapped-own-v1';

const songKey = (s: Song) => (s.t + '|' + s.a).toLowerCase();

function loadFix(): Record<string, number | null> {
  try {
    return JSON.parse(localStorage.getItem(FIX_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function saveFix(s: Song) {
  try {
    const f = loadFix();
    f[songKey(s)] = s.y;
    localStorage.setItem(FIX_KEY, JSON.stringify(f));
  } catch {
    /* storage unavailable: the correction lasts until reload */
  }
}

export function withFix(list: Song[]): Song[] {
  const f = loadFix();
  return list.map((s) => {
    const k = songKey(s);
    return { ...s, y: k in f ? f[k] : s.y };
  });
}

export function loadOwn(): { name: string; songs: Song[] }[] {
  try {
    const a = JSON.parse(localStorage.getItem(OWN_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

export function saveOwn(decks: Deck[]) {
  try {
    const own = decks.filter((d) => d.own && !d.local).map((d) => ({ name: d.name, songs: d.songs }));
    localStorage.setItem(OWN_KEY, JSON.stringify(own));
  } catch {
    /* storage unavailable or full */
  }
}
