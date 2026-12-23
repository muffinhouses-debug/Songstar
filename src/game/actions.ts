/* Connects the pure rules to sound, music and rendering. The UI calls only these. */
import { ensureCtx } from '../audio/context';
import { playMystery, resetAudio, stopAudio } from '../audio/player';
import { sfx } from '../audio/sfx';
import { TRANSITIONS } from '../lib/transitions';
import { saveOwn, saveSettings, withFix } from '../lib/storage';
import { activate } from '../services/spotify';
import { syncYears, withKnownYears } from '../services/years';
import { songsFromCSV } from '../lib/csv';
import { S, emit } from '../store';
import type { Deck } from '../types';
import { GAME, type GameAction, type Result, start } from './rules';

const toTop = () => window.scrollTo({ top: 0 });

/** Animation flags only live until the next action. */
function clearFlags() {
  S.txNew = false;
  S.hsNew = null;
}

/** Applies a settings or screen change and re-renders. */
export function update(change: () => void) {
  clearFlags();
  change();
  if (S.phase === 'setup' || S.phase === 'end') stopAudio();
  if (S.phase === 'setup') saveSettings(S);
  emit();
}

function startMusic() {
  if (S.phase === 'play' || S.phase === 'draw') playMystery();
}

/** Lets controllers answer a move with vibration. */
export const resultListeners = new Set<(act: GameAction, r: Result) => void>();

export function play(act: GameAction, i = 0) {
  let r: Result | null = null;
  update(() => {
    r = GAME[act](S, i);
    if (r?.reveal) pickTransition();
  });
  const res = r as Result | null;
  if (!res) return;
  resultListeners.forEach((f) => f(act, res));
  if (res.reveal) {
    sfx(S.tx!);
    if (act !== 'flip') setTimeout(() => sfx(res.ok ? 'ok' : 'no'), 800);
  }
  if (res.end) setTimeout(() => sfx('fanfare'), 150);
  if (res.hs) sfx('hitster');
  if (res.thief) setTimeout(() => sfx('ok'), 1500);
  if (act === 'next' || act === 'draw' || res.end) toTop();
  if (res.card) startMusic();
}

function pickTransition() {
  let n: number;
  do n = Math.floor(Math.random() * TRANSITIONS.length);
  while (TRANSITIONS[n][0] === S.tx);
  S.tx = TRANSITIONS[n][0];
  S.txNew = true;
  S.txSeq++;
}

export function newGame(keepPlayers: boolean) {
  activate();
  update(() => {
    resetAudio();
    start(S, keepPlayers);
  });
  toTop();
  startMusic();
}

export function toSetup() {
  update(() => (S.phase = 'setup'));
  toTop();
}

/* ===== character select ===== */
export function openSelect(i: number) {
  update(() => {
    S.sel = { i, ready: S.roster.map(() => false) };
    S.phase = 'select';
  });
  toTop();
}

export function pickChar(id: string) {
  update(() => {
    const act = S.sel!.i;
    const o = S.roster.findIndex((r) => r.char === id);
    if (o >= 0 && o !== act) {
      if (S.sel!.ready[o]) return;
      S.roster[o].char = S.roster[act].char; /* swap with a player who has not locked in yet */
    }
    S.roster[act].char = id;
  });
  sfx('tick');
}

export function editPlayer(i: number) {
  update(() => {
    S.sel!.ready[i] = false;
    S.sel!.i = i;
  });
  sfx('tick');
}

export function ready() {
  update(() => {
    const sel = S.sel!;
    const n = S.roster.length;
    sel.ready[sel.i] = true;
    for (let k = 1; k <= n; k++) {
      const j = (sel.i + k) % n;
      if (!sel.ready[j]) {
        sel.i = j;
        break;
      }
    }
  });
  sfx('ok');
}

/* ===== setup ===== */
export function setSound(on: boolean) {
  update(() => (S.sfx = on));
  if (on) {
    ensureCtx();
    sfx('fade');
  }
}

function importText(txt: string, name: string) {
  const res = songsFromCSV(txt, name);
  if ('error' in res) return res.error;
  const { songs } = res;
  S.decks.forEach((d) => {
    if (!d.own) d.on = false;
  });
  S.decks.unshift({ name, sub: 'Deine Playlist', on: true, own: true, songs: withKnownYears(withFix(songs.map((s) => ({ ...s, y0: s.y })))) });
  saveOwn(S.decks);
  const miss = songs.filter((s) => !s.y).length;
  const direct = songs.filter((s) => s.u).length;
  return (
    `„${name}“ mit ${songs.length} Songs geladen` +
    (direct === songs.length ? ', alle mit direktem Spotify-Link.' : '.') +
    (miss ? ` ${miss} Songs haben kein Jahr, trag es unter „Songliste prüfen“ ein.` : '')
  );
}

export async function importCSVFiles(files: File[]) {
  try {
    const list = await Promise.all(
      files.map(async (f) => ({ x: await f.text(), n: f.name.replace(/\.(csv|tsv|txt)$/i, '') })),
    );
    update(() => (S.msg = list.map((o) => importText(o.x, o.n)).join(' ')));
    void syncYears();
  } catch {
    update(() => (S.msg = 'Die Datei konnte nicht gelesen werden.'));
  }
}

export function toggleDeck(d: Deck, on: boolean) {
  update(() => {
    d.on = on;
    saveOwn(S.decks);
  });
  void syncYears();
}

export function removeDeck(i: number) {
  update(() => {
    S.decks.splice(i, 1);
    if (!S.decks.some((d) => d.on)) S.decks.forEach((d) => (d.on = true));
    saveOwn(S.decks);
    S.msg = '';
  });
  void syncYears();
}
