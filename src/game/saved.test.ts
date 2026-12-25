import { beforeEach, expect, it, vi } from 'vitest';
import type { Song } from '../types';

let saved: Map<string, string>;
const songs: Song[] = [1980, 1990, 2000, 2010, 2020].map((y) => ({ t: 'T' + y, a: 'A', y, u: null, w: [] }));

/** Loads the modules anew, as a reload of the page does. */
async function open() {
  vi.resetModules();
  const { S } = await import('../store');
  return { S, ...(await import('./saved')), ...(await import('./rules')) };
}

beforeEach(() => {
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
});

async function playing(list = songs) {
  const page = await open();
  page.S.decks = [{ name: 'D', sub: '', on: true, songs: list }];
  page.S.chips0 = 1;
  page.start(page.S, false);
  return page;
}

it('goes on at the same place after a reload', async () => {
  const before = await playing();
  before.GAME.slot(before.S, 1);
  before.S.game = before.gameId();
  before.saveGame(before.S, 42);

  const after = await open();
  const game = after.loadGame()!;
  expect(game.at).toBe(42);
  after.restoreGame(after.S, game);
  for (const k of ['phase', 'players', 'deck', 'cur', 'mystery', 'slot', 'pool', 'game'] as const) expect(after.S[k]).toEqual(before.S[k]);
});

it('gives the full time to call HITSTER! again', async () => {
  const before = await playing();
  before.GAME.slot(before.S, 0);
  before.GAME.lock(before.S);
  before.S.callUntil = 1;
  before.saveGame(before.S);

  const after = await open();
  after.restoreGame(after.S, after.loadGame()!);
  expect(after.S.callUntil).toBeGreaterThan(Date.now() + after.CALL_MS - 1000);
});

it('keeps the game when going back to the setup, and forgets it when it is over', async () => {
  const { S, saveGame, loadGame } = await playing();
  saveGame(S);
  S.phase = 'setup';
  saveGame(S);
  expect(loadGame()).not.toBeNull();
  S.phase = 'end';
  saveGame(S);
  expect(loadGame()).toBeNull();
});

it('replaces the songs when a new game starts', async () => {
  const { S, saveGame, loadGame, start } = await playing();
  saveGame(S);
  S.decks[0].songs = songs.slice(0, 4).map((s) => ({ ...s, t: 'new ' + s.t }));
  start(S, false);
  saveGame(S);
  expect(loadGame()!.pool).toEqual(S.pool);
});

it('offers nothing if the songs do not fit into the storage', async () => {
  const { S, saveGame, loadGame } = await playing();
  localStorage.setItem = () => {
    throw new Error('full');
  };
  saveGame(S);
  saveGame(S);
  expect(loadGame()).toBeNull();
});

it('counts the files that have to be chosen again', async () => {
  const files = new Map<string, File>();
  const { S, saveGame, loadGame, songsLeft } = await playing(songs.map((s) => ({ ...s, f: s.t })));
  saveGame(S);
  const left = 2; /* five songs, three of them on the timelines */
  expect(songsLeft(loadGame()!, files)).toEqual({ total: left, missing: left, streamed: false });
  files.set(S.pool[S.mystery!].f!, {} as File);
  expect(songsLeft(loadGame()!, files).missing).toBe(left - 1);
});
