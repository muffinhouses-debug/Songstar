/* Placeholder figures until real artwork exists. Artwork per character goes in public/chars/<id>/
   (see public/chars/README.md). List the files that exist in "bilder", e.g. bilder: ['pick', 'dance']. */
import { keep } from '../live/keep';
import { S } from '../store';

export type ImageKind = 'pick' | 'dance' | 'right' | 'wrong' | 'hitster' | 'win' | 'podium' | 'backdrop';
/** `dance` only moves while music plays, `turn` always does. */
export type Mood = 'idle' | 'dance' | 'turn' | 'win' | 'clap' | 'cheer' | 'sad' | 'pose';

export interface Character {
  id: string;
  name: string;
  color: string;
  acc: string;
  bilder?: ImageKind[];
}

export const CHARS: Character[] = [
  { id: 'disco', name: 'Disco Dani', color: '#ff6fae', acc: 'afro' },
  { id: 'dj', name: 'DJ Kai', color: '#9fd8ff', acc: 'phones' },
  { id: 'rocky', name: 'Rocky', color: '#ff9a3d', acc: 'mohawk' },
  { id: 'queen', name: 'Queen Q', color: '#d7ff3c', acc: 'crown' },
  { id: 'cappy', name: 'Cappy', color: '#ff5a4e', acc: 'cap' },
  { id: 'bowie', name: 'Bowie', color: '#c3a2ff', acc: 'bow' },
  { id: 'robo', name: 'Robo', color: '#cfd5dd', acc: 'antenna' },
  { id: 'joe', name: 'Cowboy Joe', color: '#e8bb7a', acc: 'hat' },
];
const HOST: Character = { id: 'host', name: 'DJ', color: '#ffffff', acc: 'shades' };

const FILE_NAMES: Record<ImageKind, string> = {
  pick: 'auswahl.png', dance: 'tanz.gif', right: 'richtig.gif', wrong: 'falsch.gif',
  hitster: 'hitster.gif', win: 'sieg.gif', podium: 'podest.gif', backdrop: 'hintergrund.png',
};
export const IMAGE_KINDS: [ImageKind, string][] = [
  ['pick', 'Auswahlbild'], ['dance', 'Tanz'], ['right', 'Richtig'], ['wrong', 'Falsch'],
  ['hitster', 'Hitster!'], ['win', 'Sieg'], ['podium', 'Podest'], ['backdrop', 'Hintergrund'],
];
const FALLBACKS: Record<ImageKind, ImageKind[]> = {
  pick: ['pick', 'dance'],
  dance: ['dance', 'pick'],
  right: ['right', 'win', 'dance', 'pick'],
  wrong: ['wrong', 'pick', 'dance'],
  hitster: ['hitster', 'win', 'dance', 'pick'],
  win: ['win', 'dance', 'pick'],
  podium: ['podium', 'win', 'pick'],
  backdrop: ['backdrop'],
};

/* true once public/chars/hintergrund.png exists: one backdrop behind every character that has none of its own */
export const HINTERGRUND_FUER_ALLE = false;

/** Pictures loaded in the workshop: this browser only, until the page reloads. */
export const workshopImages = keep('workshop', (): Record<string, Partial<Record<ImageKind, string>>> => ({}));

export const charOf = (id: string) => CHARS.find((c) => c.id === id) || HOST;
export const charName = (id: string) => S.charNames[id] || charOf(id).name;

export function charImage(id: string, kind: ImageKind): string | null {
  const c = charOf(id);
  const own = workshopImages[id] || {};
  for (const k of FALLBACKS[kind]) {
    const url = own[k] || (c.bilder?.includes(k) ? `chars/${id}/${FILE_NAMES[k]}` : null);
    if (url) return url;
  }
  return null;
}

/** What stands behind a character instead of the drawn circle: its own backdrop, else the shared one. */
export const backdropOf = (id: string) => charImage(id, 'backdrop') || (HINTERGRUND_FUER_ALLE ? 'chars/hintergrund.png' : null);
