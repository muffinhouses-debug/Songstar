/* The running game in this browser, so that it can go on after the page was reloaded or closed. */
import { keep } from '../live/keep';
import type { PoolSong, State } from '../types';
import { CALL_MS } from './rules';

const GAME_KEY = 'songstar-game-v1';
/* the songs are large and stay the same for the whole game, so they are written only once */
const POOL_KEY = 'songstar-game-pool-v1';

const FIELDS = [
  'phase', 'mode', 'target', 'players', 'deck', 'cur', 'order', 'mystery', 'slot', 'locked', 'callUntil', 'chal', 'placing', 'cursor', 'peek',
  'game', 'last', 'earned', 'flipped', 'drawn', 'log', 'cardFx', 'cardFxFor', 'tx',
] as const;

export interface SavedGame {
  state: Pick<State, (typeof FIELDS)[number]>;
  pool: PoolSong[];
  /** Position in the current song, in seconds. */
  at?: number;
}

/** Which songs are stored, and under which id; an empty id means that they did not fit. */
const M = keep('saved-game', () => ({ pool: null as PoolSong[] | null, id: '' }));

export function clearGame() {
  M.pool = null;
  M.id = '';
  try {
    localStorage.removeItem(GAME_KEY);
    localStorage.removeItem(POOL_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Stores the game if one is running, and forgets it once it is over. */
export function saveGame(S: State, at?: number) {
  if (S.phase === 'end' || (S.phase === 'draw' && S.mystery === null)) return clearGame();
  if (S.phase !== 'play' && S.phase !== 'reveal' && S.phase !== 'draw') return;
  try {
    if (M.pool !== S.pool) {
      clearGame();
      M.pool = S.pool;
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
      localStorage.setItem(POOL_KEY, JSON.stringify({ id, pool: S.pool }));
      M.id = id;
    }
    if (!M.id) return;
    const state = Object.fromEntries(FIELDS.map((k) => [k, S[k]]));
    localStorage.setItem(GAME_KEY, JSON.stringify({ id: M.id, state, at }));
  } catch {
    /* storage unavailable or full: this game cannot be resumed */
  }
}

export function loadGame(): SavedGame | null {
  try {
    const game = JSON.parse(localStorage.getItem(GAME_KEY) || 'null');
    const songs = JSON.parse(localStorage.getItem(POOL_KEY) || 'null');
    if (!game?.state || !songs?.pool || game.id !== songs.id) return null;
    return { state: game.state, pool: songs.pool, at: game.at };
  } catch {
    return null;
  }
}

/** Identifies a game in the history. */
export const gameId = () => ({ id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12), start: Date.now() });

export function restoreGame(S: State, saved: SavedGame) {
  /* games stored before there was a history have no id */
  Object.assign(S, { order: [] }, saved.state, { game: saved.state.game ?? gameId(), pool: saved.pool, prep: false, aerr: false, perr: '', hsAt: 0, hsNew: null, sel: null, yearEdit: null, msg: '' });
  /* the others get their full time again to call HITSTER! */
  if (S.callUntil) S.callUntil = Date.now() + CALL_MS;
}

/** Songs still to be played, and how many of them are files that have to be chosen again. */
export function songsLeft({ state, pool }: SavedGame, files: Map<string, File>) {
  const left = [...(state.mystery === null ? [] : [state.mystery]), ...state.deck].map((id) => pool[id]);
  return {
    total: left.length,
    missing: left.filter((s) => s.f && !files.has(s.f)).length,
    streamed: left.some((s) => !s.f),
  };
}
