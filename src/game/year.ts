/* Correcting a wrong year right after the reveal, by controller, mouse or keyboard. */
import { sfx } from '../audio/sfx';
import { rumble } from '../input/pads';
import { songKey } from '../lib/songKey';
import { saveFix, saveOwn } from '../lib/storage';
import { recordGame } from '../services/history';
import { S } from '../store';
import type { Song } from '../types';
import { update } from './actions';
import { correctYear, fixable, verdict, winner } from './rules';

export const FIRST_YEAR = 1900;
export const lastYear = () => new Date().getFullYear();
export const isYear = (y: number) => Number.isInteger(y) && y >= FIRST_YEAR && y <= lastYear();

const serviceName = (s: Song) => (s.am ? 'Apple Music' : s.sp || s.u ? 'Spotify' : s.f ? 'Datei' : 'Playlist');

/** Other years the sources gave for this song. */
export function guesses(s: Song & { y: number }) {
  const list: { y: number; from: string }[] = [];
  const add = (y: number | null | undefined, from: string) => {
    if (y && isYear(y) && y !== s.y && !list.some((g) => g.y === y)) list.push({ y, from });
  };
  add(s.mb, 'MusicBrainz');
  add(s.y0, serviceName(s));
  return list;
}

/** Starts at the other year if the sources disagree, since that is often the right one. */
const draft = (id: number) => ({ id, y: guesses(S.pool[id])[0]?.y ?? S.pool[id].y });

export function openYear(by: number | null = null) {
  const [id] = fixable(S);
  if (id === undefined) return;
  update(() => (S.yearEdit = { by, ...draft(id) }));
  sfx('tick');
}

export const closeYear = () => {
  if (S.yearEdit) update(() => (S.yearEdit = null));
};

export function setYear(y: number | null) {
  if (S.yearEdit) update(() => (S.yearEdit!.y = y));
}

export function stepYear(by: number) {
  const e = S.yearEdit;
  if (e) setYear(Math.max(FIRST_YEAR, Math.min(lastYear(), (e.y ?? S.pool[e.id].y) + by)));
}

/** On to the next year one of the sources gave. */
export function nextGuess() {
  const e = S.yearEdit!;
  const list = guesses(S.pool[e.id]);
  if (!list.length) return false;
  setYear(list[(list.findIndex((g) => g.y === e.y) + 1) % list.length].y);
  return true;
}

export function pickYearCard(id: number) {
  if (S.yearEdit && fixable(S).includes(id)) update(() => Object.assign(S.yearEdit!, draft(id)));
}

export function nextYearCard() {
  const ids = fixable(S);
  pickYearCard(ids[(ids.indexOf(S.yearEdit!.id) + 1) % ids.length]);
}

export const canApply = () => !!S.yearEdit && S.yearEdit.y !== null && S.yearEdit.y !== S.pool[S.yearEdit.id].y;

/** What the new year would change, in words. */
export function outcome(): string {
  const { id, y } = S.yearEdit!;
  if (y === null) return `Gib ein Jahr von ${FIRST_YEAR} bis ${lastYear()} ein.`;
  if (y === S.pool[id].y) return 'Dieses Jahr steht schon auf der Karte.';
  if (S.phase !== 'reveal') return 'Das neue Jahr gilt ab sofort.';
  if (id !== S.last!.id) return 'Die Karte rückt an ihren neuen Platz. Die Wertung bleibt.';
  const [from, to] = [winner(S, S.last!), winner(S, verdict(S, y))];
  const name = (i: number) => S.players[i].name;
  if (from === to) return to === null ? 'Auch damit lag niemand richtig.' : `${name(to)} liegt weiter richtig und behält die Karte.`;
  if (to === null) return `${name(from!)} lag damit falsch und gibt die Karte ab.`;
  return `${name(to)} lag damit richtig und bekommt die Karte${from === null ? '' : ` von ${name(from)}`}.`;
}

/** Takes over the new year, for this game and all later ones. */
export function applyYearEdit(): boolean {
  if (!canApply()) return false;
  const { id, y } = S.yearEdit!;
  const before = S.last && winner(S, S.last);
  let done = false;
  update(() => {
    done = correctYear(S, id, y!);
    S.yearEdit = null;
    if (!done) return;
    const song = S.pool[id];
    saveFix(song);
    for (const s of S.decks.flatMap((d) => d.songs)) {
      if (songKey(s) !== songKey(song)) continue;
      if (s.y0 === undefined) s.y0 = s.y;
      s.y = y;
      s.check = false;
    }
    saveOwn(S.decks);
    recordGame();
  });
  if (!done) return false;
  const after = S.last && winner(S, S.last);
  if (S.phase !== 'reveal' || before === after) sfx('tick');
  else {
    sfx(after === null ? 'no' : 'ok');
    /* after the short answer to the press itself */
    setTimeout(() => {
      if (before !== null) rumble(before, 'lose');
      if (after !== null) rumble(after, 'win');
    }, 200);
  }
  return true;
}
