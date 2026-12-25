import { describe, expect, it } from 'vitest';
import type { PoolSong, State } from '../types';
import { buildPool, CALL_MS, correctYear, fixable, GAME, nextPlayer, ranking, start, turnOrder } from './rules';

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
    deck: [4], cur: 0, mystery: 0, slot: null, locked: false, callUntil: 0, chal: [], placing: null, target: 7,
    phase: 'play', earned: false, last: null,
    ...over,
  } as State;
}

/** Logs in the gap, if that has not happened yet, and lets the timer run out. */
function reveal(S: State) {
  GAME.lock(S);
  return GAME.reveal(S);
}

describe('time to call HITSTER!', () => {
  it('starts with the login, not before', () => {
    const S = game();
    GAME.slot(S, 1);
    expect(GAME.hitster(S, 1)).toBeNull();
    expect(GAME.reveal(S)).toBeNull();
    expect(GAME.lock(S)).toEqual({});
    expect(S.phase).toBe('play');
    expect(S.callUntil).toBeGreaterThan(Date.now() + CALL_MS - 1000);
    /* the login is final */
    for (const r of [GAME.slot(S, 0), GAME.peek(S, 0), GAME.skip(S), GAME.lock(S)]) expect(r).toBeNull();
  });

  it('stops for a call and starts again once the gap is picked', () => {
    const S = game();
    /* three gaps and a third player, so somebody can still call */
    S.players[0].cards = [1, 2];
    S.players.push({ name: 'C', char: 'queen', cards: [4], chips: 1 });
    GAME.slot(S, 1);
    GAME.lock(S);
    expect(GAME.hitster(S, 1)).toEqual({ hs: true });
    expect(S.callUntil).toBe(0);
    GAME.slot(S, 0);
    expect(S.phase).toBe('play');
    expect(S.callUntil).toBeGreaterThan(Date.now() + CALL_MS - 1000);
  });

  it('gives the chip back when the song turns out to be unplayable', () => {
    const S = game();
    GAME.slot(S, 1);
    GAME.lock(S);
    GAME.hitster(S, 1);
    GAME.skipfree(S);
    expect(S).toMatchObject({ locked: false, callUntil: 0, chal: [], placing: null, slot: null });
    expect(S.players[1].chips).toBe(2);
  });

  it('is left out when nobody could call', () => {
    const [alone, broke] = [game(), game()];
    alone.players.pop();
    broke.players[1].chips = 0;
    for (const S of [alone, broke]) {
      GAME.slot(S, 0);
      expect(GAME.lock(S)).toMatchObject({ reveal: true });
      expect(S).toMatchObject({ phase: 'reveal', callUntil: 0 });
    }
  });

  it('ends with the last player who could call', () => {
    const S = game();
    S.players[0].cards = [1, 3, 2, 4];
    for (const name of ['C', 'D']) S.players.push({ name, char: 'queen', cards: [4], chips: 1 });
    GAME.slot(S, 4);
    GAME.lock(S);
    for (const [caller, gap] of [[1, 1], [2, 2]]) {
      GAME.hitster(S, caller);
      expect(GAME.slot(S, gap)).toEqual({});
    }
    GAME.hitster(S, 3);
    expect(GAME.slot(S, 0)).toMatchObject({ reveal: true, thief: true });
    expect(S.last!.thief).toBe(3);
  });
});

describe('lock', () => {
  it('keeps a correctly placed card', () => {
    const S = game();
    GAME.slot(S, 0);
    expect(reveal(S)).toMatchObject({ ok: true });
    expect(S.players[0].cards).toEqual([0, 1]);
  });

  it('accepts either side of a card from the same year', () => {
    for (const slot of [0, 1]) {
      const S = game({ mystery: 3 });
      GAME.slot(S, slot);
      expect(reveal(S)).toMatchObject({ ok: true });
    }
  });

  it('gives a wrongly placed card to a correct HITSTER! call', () => {
    const S = game();
    GAME.slot(S, 1);
    GAME.lock(S);
    GAME.hitster(S, 1);
    expect(GAME.slot(S, 0)).toMatchObject({ ok: false, thief: true });
    expect(S.players[0].cards).toEqual([1]);
    expect(S.players[1].cards).toEqual([0, 2]);
    expect(S.players[1].chips).toBe(1);
  });

  it('waits until the caller has picked a gap', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.lock(S);
    GAME.hitster(S, 1);
    expect(reveal(S)).toBeNull();
    expect(GAME.slot(S, 0)).toBeNull();
  });
});

describe('chips', () => {
  it('does not allow HITSTER! without a chip or for the active player', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.lock(S);
    expect(GAME.hitster(S, 0)).toBeNull();
    S.players[1].chips = 0;
    expect(GAME.hitster(S, 1)).toBeNull();
  });
});

it('ends the game when a player reaches the target', () => {
  const S = game({ target: 2 });
  GAME.slot(S, 0);
  reveal(S);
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

  it('logs guesses, HITSTER! calls, skipped cards and named titles', () => {
    const S = game({ mystery: 4, log: [] });
    GAME.slot(S, 0);
    GAME.lock(S);
    GAME.hitster(S, 1);
    GAME.slot(S, 1);
    GAME.earn(S);
    expect(S.log).toEqual([{ p: 0, song: 4, how: 'guess', ok: false, chal: [{ pi: 1, ok: true }], thief: 1, earned: true }]);
    const T = game({ log: [] });
    GAME.skip(T);
    expect(T.log!.map((e) => e.how)).toEqual(['skip']);
  });
});

describe('turn order', () => {
  const fresh = (drawOrder: boolean) => {
    const S = game({ mode: 'timeline', songPick: 'all', chips0: 0, drawOrder, players: [] });
    S.decks = [{ name: 'D', sub: '', on: true, songs: Array.from({ length: 12 }, (_, i) => song(1980 + i)) }];
    S.roster = ['A', 'B', 'C', 'D'].map((name) => ({ name, char: name }));
    start(S, false);
    return S;
  };

  it('is as listed and starts at once unless lots are drawn', () => {
    const S = fresh(false);
    expect(S.phase).toBe('play');
    expect(turnOrder(S)).toEqual([0, 1, 2, 3]);
    expect(S.cur).toBe(0);
  });

  it('shows the drawn order first, keeps the players in place and follows it round after round', () => {
    const S = fresh(true);
    expect(S.phase).toBe('order');
    expect(S.players.map((p) => p.name)).toEqual(['A', 'B', 'C', 'D']);
    expect(S.order.slice().sort()).toEqual([0, 1, 2, 3]);
    S.order = [2, 0, 3, 1];
    S.cur = 2;
    expect(GAME.begin(S)).toEqual({ card: true });
    expect(GAME.begin(S)).toBeNull();
    const seen = [S.cur];
    for (let i = 0; i < 4; i++) {
      GAME.next(S);
      seen.push(S.cur);
    }
    expect(seen).toEqual([2, 0, 3, 1, 2]);
  });

  it('falls back to the listed order for games stored without one', () => {
    const S = game({ cur: 1 });
    expect(nextPlayer(S)).toBe(0);
  });
});

describe('correcting a year after the reveal', () => {
  /* A has 1990 and 2010, the song counts as 1980 */
  const round = (slot: number, call?: number) => {
    const S = game({ log: [] });
    S.players[0].cards = [1, 4];
    GAME.slot(S, slot);
    GAME.lock(S);
    if (call !== undefined) {
      GAME.hitster(S, 1);
      GAME.slot(S, call);
    }
    if (S.phase === 'play') GAME.reveal(S);
    return S;
  };

  it('gives the card to the player who was right after all', () => {
    const S = round(1);
    expect(S.last!.ok).toBe(false);
    expect(correctYear(S, 0, 2000)).toBe(true);
    expect(S.last).toMatchObject({ ok: true, thief: null });
    expect(S.players[0].cards).toEqual([1, 0, 4]);
    expect(S.log[0]).toMatchObject({ ok: true, thief: null });
    /* and back again */
    correctYear(S, 0, 1980);
    expect(S.last!.ok).toBe(false);
    expect(S.players[0].cards).toEqual([1, 4]);
  });

  it('moves the card between the player and a HITSTER! call, but no chips', () => {
    const S = round(1, 0);
    expect(S.last!.thief).toBe(1);
    expect(S.players[1].cards).toEqual([0, 2]);
    const chips = S.players.map((p) => p.chips);
    correctYear(S, 0, 2005);
    expect(S.last).toMatchObject({ ok: true, thief: null, chal: [{ pi: 1, ok: false }] });
    expect(S.players.map((p) => p.cards)).toEqual([[1, 0, 4], [2]]);
    expect(S.players.map((p) => p.chips)).toEqual(chips);
    correctYear(S, 0, 2015);
    expect(S.players.map((p) => p.cards)).toEqual([[1, 4], [2]]);
    expect(S.log[0]).toMatchObject({ ok: false, thief: null, chal: [{ pi: 1, ok: false }] });
  });

  it('moves another card without judging the round again', () => {
    const S = round(0);
    expect(S.last!.ok).toBe(true);
    expect(fixable(S)).toEqual([0, 1, 4]);
    correctYear(S, 1, 1970);
    expect(S.players[0].cards).toEqual([1, 0, 4]);
    expect(S.last!.ok).toBe(true);
    /* the song is still judged by the years that were visible */
    correctYear(S, 0, 1985);
    expect(S.last!.ok).toBe(true);
    expect(S.players[0].cards).toEqual([1, 0, 4]);
  });

  it('is only possible for cards on the screen', () => {
    expect(correctYear(round(0), 2, 1970)).toBe(false);
    expect(correctYear(game(), 0, 1970)).toBe(false);
    const S = game({ phase: 'draw', flipped: true });
    expect(correctYear(S, 0, 1970)).toBe(true);
    expect(S.pool[0]).toMatchObject({ y: 1970, y0: 1980, check: false });
  });
});
