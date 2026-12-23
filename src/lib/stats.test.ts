import { describe, expect, it } from 'vitest';
import type { PoolSong, State } from '../types';
import { decadeOf, playerStats, rate } from './stats';

const song = (y: number, g?: string): PoolSong => ({ t: 'T', a: 'A', y, u: null, w: [], pl: 'P', g });

describe('statistics', () => {
  it('counts turns, calls and the best decade and genre per player', () => {
    const S = {
      pool: [song(1985, 'Pop'), song(1999, 'Rock'), song(2004, 'Rock'), song(2010)],
      players: [{}, {}],
      log: [
        { p: 0, song: 0, how: 'guess', ok: true },
        { p: 0, song: 1, how: 'guess', ok: false, chal: [{ pi: 1, ok: true }], thief: 1, earned: true },
        { p: 1, song: 2, how: 'guess', ok: true },
        { p: 0, song: 3, how: 'buy', ok: true },
        { p: 1, song: 3, how: 'skip', ok: false },
      ],
    } as unknown as State;
    const [a, b] = playerStats(S);
    expect(a).toMatchObject({ turns: 2, right: 1, bought: 1, named: 1, calls: 0, bestDecade: '80er', bestGenre: 'Pop' });
    expect(b).toMatchObject({ turns: 1, right: 1, skipped: 1, calls: 1, steals: 1, bestGenre: 'Rock' });
    expect(b.genres.Rock).toEqual({ right: 2, total: 2 });
    expect(rate(a)).toBe(50);
  });

  it('names decades', () => {
    expect([decadeOf(1975), decadeOf(1999), decadeOf(2004), decadeOf(2021)]).toEqual(['70er', '90er', '2000er', '2020er']);
  });
});
