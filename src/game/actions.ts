/* Connects the pure rules to sound, music and rendering. The UI calls only these. */
import { ensureCtx } from '../audio/context';
import { isRevealed } from '../audio/level';
import { isCurrent, playMystery, position, resetAudio, sourceOf, stopAudio, syncLevel } from '../audio/player';
import { sfx } from '../audio/sfx';
import { TRANSITIONS } from '../lib/transitions';
import { keep } from '../live/keep';
import { saveOwn, saveSettings, withFix } from '../lib/storage';
import { hasTwins } from '../lib/people';
import { recordGame, rememberName } from '../services/history';
import { activate } from '../services/spotify';
import { syncYears, withKnownYears } from '../services/years';
import { songsFromCSV } from '../lib/csv';
import { CHARS } from '../characters/chars';
import { swapPads } from '../input/pads';
import { S, emit } from '../store';
import type { Deck, State } from '../types';
import { GAME, type GameAction, type Result, songPool, songsNeeded, start } from './rules';
import { gameId, restoreGame, saveGame, type SavedGame } from './saved';

const toTop = () => window.scrollTo({ top: 0 });

/** Animation flags only live until the next action. */
function clearFlags() {
  S.txNew = false;
  S.hsNew = null;
}

let callTimer: ReturnType<typeof setTimeout> | undefined;

/** Reveals the song once the time to call HITSTER! is over. */
function syncCallTimer() {
  clearTimeout(callTimer);
  if (S.phase === 'play' && S.callUntil) callTimer = setTimeout(() => play('reveal'), S.callUntil - Date.now());
}

const moved = keep('last-move', () => ({ at: 0 }));
/** When the game last changed. */
export const lastMove = () => moved.at;

/** Stores the running game together with the place in the song. */
const save = () => saveGame(S, (isCurrent() && position()) || undefined);

/** Takes over a game that is already running, after an update. */
export function startGame(signal: AbortSignal) {
  /* begun under a version that did not record games */
  if (S.phase !== 'setup' && S.phase !== 'lobby' && S.phase !== 'select') S.game ??= gameId();
  clearFlags();
  syncCallTimer();
  signal.addEventListener('abort', () => clearTimeout(callTimer));
  /* the song has played on since the last move */
  window.addEventListener('pagehide', save, { signal });
}

/** Applies a settings or screen change and re-renders. */
export function update(change: () => void) {
  moved.at = Date.now();
  clearFlags();
  change();
  if (S.phase === 'setup' || S.phase === 'lobby' || S.phase === 'end') stopAudio();
  if (S.phase === 'setup' || S.phase === 'lobby') saveSettings(S);
  syncLevel();
  syncCallTimer();
  save();
  emit();
}

function startMusic() {
  if (S.phase === 'play' || S.phase === 'draw') playMystery();
}

/** Lets controllers answer a move with vibration. */
export const resultListeners = new Set<(act: GameAction, r: Result) => void>();

/** Returns whether the action was allowed. */
export function play(act: GameAction, i = 0): boolean {
  let r: Result | null = null;
  update(() => {
    r = GAME[act](S, i);
    if (r?.reveal) pickTransition();
    if (r && (r.reveal || r.end || act === 'skip' || act === 'earn')) recordGame();
  });
  const res = r as Result | null;
  if (!res) return false;
  resultListeners.forEach((f) => f(act, res));
  if (res.reveal) {
    if (S.revealMusic === 0) stopAudio();
    sfx(S.tx!);
    if (act !== 'flip') setTimeout(() => sfx(res.ok ? 'ok' : 'no'), 800);
  }
  if (res.end) setTimeout(() => sfx('fanfare'), 150);
  if (act === 'lock' && !res.reveal) sfx('tick');
  if (res.hs) sfx('hitster');
  if (res.thief) setTimeout(() => sfx('ok'), 1500);
  if (act === 'begin' || act === 'next' || act === 'draw' || res.end) toTop();
  if (res.card) startMusic();
  return true;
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
  if (songPool(S).length < songsNeeded(S, keepPlayers)) return;
  if (!keepPlayers && S.mode === 'timeline' && hasTwins(S.roster.map((r) => r.name))) return;
  saveSettings(S);
  activate();
  /* the draw comes first, so the song starts too long after the click to unlock sound itself */
  if (S.drawOrder) ensureCtx();
  update(() => {
    resetAudio();
    start(S, keepPlayers);
    S.game = gameId();
  });
  /* for the first player it is a turn like any other */
  if (S.phase === 'play') resultListeners.forEach((f) => f('next', { card: true }));
  toTop();
  startMusic();
}

/** Goes on with a stored game, including the song that was playing. */
export function resumeGame(saved: SavedGame) {
  activate();
  update(() => {
    resetAudio();
    restoreGame(S, saved);
  });
  if (S.phase === 'play' && !S.locked) resultListeners.forEach((f) => f('next', { card: true }));
  toTop();
  if (!isRevealed(S) || S.revealMusic > 0) playMystery(saved.at);
}

export function toSetup() {
  save();
  update(() => (S.phase = 'setup'));
  toTop();
}

/** The game settings: playlists, players, rules, then on to the character select. */
export function openLobby() {
  update(() => (S.phase = 'lobby'));
  toTop();
}

/** "Start!" in the game settings; the timeline game goes on to the character select first. */
export function startFromLobby() {
  if (songPool(S).length < songsNeeded(S)) return false;
  if (S.mode === 'timeline') openSelect(0);
  else newGame(false);
  return true;
}

/** Adds or removes players at the end until there are n. */
export function setPlayerCount(n: number) {
  while (S.roster.length < n && canAddPlayer()) addPlayer(false);
  while (S.roster.length > Math.max(2, n)) removePlayer(S.roster.length - 1);
  saveSettings(S);
}

/* ===== character select ===== */
export function openSelect(i: number) {
  update(() => {
    S.sel = { i, ready: S.roster.map(() => false) };
    S.phase = 'select';
  });
  toTop();
}

/** A character belongs to whoever has it, "Bereit" or not: nobody else can take it. */
export const isTaken = (id: string, player: number) => S.roster.some((r, i) => i !== player && r.char === id);

/** Without a player it is the mouse choosing; controllers name theirs, so everyone can pick at once. */
export function pickChar(id: string, player = S.sel!.i) {
  if (isTaken(id, player)) return;
  update(() => {
    S.roster[player].char = id;
    /* a mouse left lying on a tile must not hide what the controller chose */
    if (player === S.sel!.i) S.sel!.hover = null;
  });
  sfx('tick');
}

export function pickRandom(player = S.sel!.i) {
  const free = CHARS.filter((c) => !isTaken(c.id, player) && c.id !== S.roster[player].char);
  if (free.length) pickChar(free[Math.floor(Math.random() * free.length)].id, player);
}

/** Takes a name from an earlier game. */
export function pickName(name: string, player: number) {
  rememberName(S.roster[player].name);
  update(() => (S.roster[player].name = name));
  sfx('tick');
}

export function editPlayer(i: number) {
  update(() => {
    S.sel!.ready[i] = false;
    S.sel!.i = i;
  });
  sfx('tick');
}

/** The "Bereit" box of a player: if the mouse was choosing for them, it moves on to the next player who is not ready. */
export function setReady(i: number, on: boolean) {
  update(() => {
    const sel = S.sel!;
    sel.ready[i] = on;
    if (!on) {
      sel.i = i;
      return;
    }
    if (i !== sel.i) return;
    sel.hover = null;
    const n = S.roster.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (!sel.ready[j]) {
        sel.i = j;
        break;
      }
    }
  });
  sfx(on ? 'ok' : 'tick');
}

/** The mouse answers for everyone at once, also for players with a controller. */
export function setAllReady() {
  update(() => {
    S.sel!.ready = S.roster.map(() => true);
    S.sel!.hover = null;
  });
  sfx('ok');
}

/** "Bereit" taken back with a controller: the mouse stays with its player, unless that one is done. */
export function takeBackReady(i: number) {
  update(() => {
    const sel = S.sel!;
    if (sel.ready[sel.i]) sel.i = i;
    sel.ready[i] = false;
  });
  sfx('tick');
}

/** Typing a name makes that player the one who chooses, without taking back "Bereit". */
export function focusPlayer(i: number) {
  if (S.sel && S.sel.i !== i && !S.sel.ready[i]) update(() => (S.sel!.i = i));
}

export const canAddPlayer = () => S.roster.length < Math.min(6, CHARS.length);

/** With the mouse, the new player is the one to choose next; someone joining with a controller chooses for themselves. */
export function addPlayer(byMouse = true) {
  const free = CHARS.find((c) => !S.roster.some((r) => r.char === c.id));
  if (!free || !canAddPlayer()) return;
  update(() => {
    S.roster.push({ name: '', char: free.id });
    S.sel?.ready.push(false);
    if (S.sel && byMouse) S.sel.i = S.roster.length - 1;
  });
  if (!byMouse) return;
  requestAnimationFrame(() => document.getElementById('p' + (S.roster.length - 1))?.focus());
}

/** The others keep their controllers; the one that is left over can join again. */
export function removePlayer(i: number) {
  for (let k = i; k < S.roster.length - 1; k++) swapPads(k, k + 1);
  update(() => {
    S.roster.splice(i, 1);
    const sel = S.sel;
    if (!sel) return;
    sel.ready.splice(i, 1);
    sel.i = Math.min(sel.i > i ? sel.i - 1 : sel.i, S.roster.length - 1);
  });
}

export const showEndTab = (tab: 'podium' | 'stats', player: number | null = null) => update(() => {
  S.endTab = tab;
  S.statFor = player;
});

/* ===== settings, also during a game ===== */
export function setSetting<K extends 'startAt' | 'fx' | 'sfx' | 'revealMusic' | 'target' | 'drawOrder' | 'chips0' | 'songPick' | 'src' | 'play'>(key: K, value: State[K]) {
  update(() => (S[key] = value));
  saveSettings(S);
}

export function setPlay(play: State['play']) {
  /* browsers only let a streaming player start after a click */
  if (play === 'game') activate();
  setSetting('play', play);
  /* the current song moves to the phone or another tab */
  const song = S.mystery === null ? undefined : S.pool[S.mystery];
  if (song && !sourceOf(song)) stopAudio();
}

export function setRevealMusic(level: number) {
  setSetting('revealMusic', level);
  if (level === 0 && isRevealed(S)) stopAudio();
}

export function setSound(on: boolean) {
  setSetting('sfx', on);
  if (on) {
    ensureCtx();
    sfx('fade');
  }
}

/* ===== setup ===== */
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
