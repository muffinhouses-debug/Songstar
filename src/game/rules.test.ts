import { describe, expect, it } from 'vitest';
import type { PoolSong, State } from '../types';
import { buildPool, GAME, ranking, start } from './rules';

const song = (y: number): PoolSong => ({ t: 'T' + y, a: 'A', y, u: null, w: [], pl: 'P' });

/* pool index:        0     1     2     3     4 */
const YEARS = [1980, 1990, 2000, 1990, 2010];

function game(over: Partial<State> = {}): State {
  return {
    pool: YEARS.map(song),
    players: [
      { name: 'A', char: 'disco', cards: [1], chips: 2 },
      { name: 'B', char: 'dj', cards: [2], chips: 2 },
    ],
    deck: [4], cur: 0, mystery: 0, slot: null, chal: [], placing: null, target: 7, cost: 1,
    phase: 'play', earned: false, last: null,
    ...over,
  } as State;
}

describe('lock', () => {
  it('keeps a correctly placed card', () => {
    const S = game();
    GAME.slot(S, 0);
    expect(GAME.lock(S)).toMatchObject({ ok: true });
    expect(S.players[0].cards).toEqual([0, 1]);
  });

  it('accepts either side of a card from the same year', () => {
    for (const slot of [0, 1]) {
      const S = game({ mystery: 3 });
      GAME.slot(S, slot);
      expect(GAME.lock(S)).toMatchObject({ ok: true });
    }
  });

  it('gives a wrongly placed card to a correct HITSTER! call', () => {
    const S = game();
    GAME.slot(S, 1);
    GAME.hitster(S, 1);
    GAME.slot(S, 0);
    expect(GAME.lock(S)).toMatchObject({ ok: false, thief: true });
    expect(S.players[0].cards).toEqual([1]);
    expect(S.players[1].cards).toEqual([0, 2]);
    expect(S.players[1].chips).toBe(1);
  });

  it('waits until the caller has picked a gap', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.hitster(S, 1);
    expect(GAME.lock(S)).toBeNull();
    expect(GAME.slot(S, 0)).toBeNull();
  });
});

describe('chips', () => {
  it('buys a card into the right place', () => {
    const S = game({ mystery: 4 });
    expect(GAME.buy(S)).toMatchObject({ ok: true });
    expect(S.players[0]).toMatchObject({ cards: [1, 4], chips: 1 });
  });

  it('does not allow HITSTER! without a chip or for the active player', () => {
    const S = game();
    GAME.slot(S, 0);
    expect(GAME.hitster(S, 0)).toBeNull();
    S.players[1].chips = 0;
    expect(GAME.hitster(S, 1)).toBeNull();
  });
});

it('ends the game when a player reaches the target', () => {
  const S = game({ target: 2 });
  GAME.slot(S, 0);
  GAME.lock(S);
  expect(GAME.next(S)).toEqual({ end: true });
  expect(ranking(S).map((p) => [p.name, p.rank])).toEqual([['A', 1], ['B', 2]]);
});

it('builds the pool without duplicates and without songs lacking a year', () => {
  const s = { t: 'X', a: 'Y', y: 2000, u: null, w: [] };
  const pool = buildPool([{ name: 'D', sub: '', on: true, songs: [s, s, { ...s, t: 'Z', y: null }] }]);
  expect(pool).toHaveLength(1);
});

it('deals one card per player and a mystery card', () => {
  const songs = [1, 2, 3, 4].map((i) => ({ t: 'S' + i, a: 'A', y: 1990 + i, u: null, w: [] }));
  const S = game({
    mode: 'timeline', players: [], chips0: 1,
    roster: [{ name: ' ', char: 'disco' }, { name: 'Bo', char: 'dj' }],
    decks: [{ name: 'D', sub: '', on: true, songs }],
  });
  start(S, false);
  expect(S.players.map((p) => [p.name, p.cards.length, p.chips])).toEqual([['Person 1', 1, 1], ['Bo', 1, 1]]);
  expect(S.deck).toHaveLength(1);
});

describe('browsing and the game log', () => {
  it('looks at a card without choosing a gap, and choosing a gap ends the look', () => {
    const S = game({ peek: null, log: [] });
    GAME.slot(S, 1);
    expect(GAME.peek(S, 0)).toEqual({});
    expect([S.slot, S.peek]).toEqual([null, 0]);
    expect(GAME.peek(S, 5)).toBeNull();
    GAME.slot(S, 0);
    expect([S.slot, S.peek]).toEqual([0, null]);
  });

  it('logs guesses, HITSTER! calls, bought and skipped cards and named titles', () => {
    const S = game({ mystery: 4, log: [] });
    GAME.slot(S, 0);
    GAME.hitster(S, 1);
    GAME.slot(S, 1);
    GAME.lock(S);
    GAME.earn(S);
    expect(S.log).toEqual([{ p: 0, song: 4, how: 'guess', ok: false, chal: [{ pi: 1, ok: true }], thief: 1, earned: true }]);
    const T = game({ log: [] });
    GAME.skip(T);
    GAME.buy(T);
    expect(T.log!.map((e) => e.how)).toEqual(['skip', 'buy']);
  });
});
