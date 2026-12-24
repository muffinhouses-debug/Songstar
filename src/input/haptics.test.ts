import { describe, expect, it } from 'vitest';
import { CALL_MS, GAME, type GameAction } from '../game/rules';
import type { PoolSong, State } from '../types';
import { motors } from './gamepad';
import { cues, PATTERNS, type Pulse } from './haptics';
import { rumbleData } from './joycon';

const song = (y: number): PoolSong => ({ t: '', a: '', y, u: null, w: [], pl: '' });

/* A is on the move with 1990 and 2000, the mystery song is from 1980 */
function game(chips = [1, 1, 1, 0]): State {
  return {
    pool: [1980, 1990, 2000, 2010, 2020].map(song), deck: [4], cur: 0, mystery: 0, slot: null, locked: false, callUntil: 0,
    players: chips.map((n, i) => ({ name: 'ABCD'[i], char: '', cards: i ? [3] : [1, 2], chips: n })),
    chal: [], placing: null, target: 7, cost: 1, phase: 'play', earned: false, last: null,
  } as unknown as State;
}

/** Everything felt after the action, as "player feel" or "player feel@ms". */
function felt(S: State, act: GameAction, i = 0) {
  const r = (GAME[act] as (S: State, i: number) => ReturnType<typeof GAME.lock>)(S, i);
  return r && cues(S, act, r).map((c) => `${S.players[c.player].name} ${c.feel}${c.at ? '@' + c.at : ''}`);
}
const invited = (p: string) => [`${p} invite`, ...[3000, 2000, 1000].map((ms) => `${p} beat@${CALL_MS - ms}`)];

describe('vibration', () => {
  it('follows a turn: login, call, pick and result', () => {
    const S = game();
    expect(felt(S, 'slot', 1)).toEqual([]);
    /* D has no chip and is left alone */
    expect(felt(S, 'lock')).toEqual(['A tick', ...invited('B'), ...invited('C')]);
    expect(felt(S, 'hitster', 1)).toEqual(['B slam', 'A alarm']);
    expect(felt(S, 'slot', 2)).toEqual(['B tick', ...invited('C')]);
    expect(felt(S, 'hitster', 2)).toEqual(['C slam', 'A alarm']);
    expect(felt(S, 'slot', 0)).toEqual(['C tick', 'A lose@800', 'B lose@800', 'C win@1500']);
    expect(felt(S, 'earn')).toEqual(['A coin']);
    expect(felt(S, 'next')).toEqual(['B turn']);
  });

  it('gives the result right away when nobody can call, and for a bought card', () => {
    const S = game([0, 0]);
    GAME.slot(S, 0);
    expect(felt(S, 'lock')).toEqual(['A tick', 'A win@800']);
    expect(felt(game(), 'buy')).toEqual(['A win@800']);
  });

  it('celebrates only the winner', () => {
    const S = game();
    S.target = 2;
    expect(felt(S, 'next')).toEqual(['A victory@150']);
  });

  it('raises the last three ticks every second', () => {
    const S = game([1, 1]);
    GAME.slot(S, 0);
    const beats = cues(S, 'lock', GAME.lock(S)!).filter((c) => c.feel === 'beat').map((c) => c.pitch);
    expect(beats).toEqual([1, 1.3, 1.6]);
  });
});

describe('motors', () => {
  it('encodes pitch and strength for a Joy-Con', () => {
    /* the neutral data of the protocol description is 320 and 160 Hz at strength 0 */
    expect(rumbleData(160, 0)).toEqual([0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40]);
    /* strengths from its table: 0.5 is 0x88 high and 0x62 low, the safe maximum 0x72 low */
    expect(rumbleData(160, 1).slice(0, 4)).toEqual([0x00, 0x89, 0x40, 0x72]);
    expect(rumbleData(160, 5)).toEqual(rumbleData(160, 1));
  });

  it('stays within valid data for every pattern', () => {
    for (const pulse of Object.values(PATTERNS).flat() as Pulse[])
      for (const hz of [pulse.hz].flat())
        for (const pitch of [1, 1.6]) {
          const data = rumbleData(hz * pitch, pulse.strength);
          expect(data.every((b) => Number.isInteger(b) && b >= 0 && b <= 0xff)).toBe(true);
          expect(data[1] & 0xfe).toBeLessThanOrEqual(0xc8);
          expect(data[3]).toBeLessThanOrEqual(0x72);
        }
  });

  it('tells low from high on two plain motors', () => {
    expect(motors({ ms: 50, strength: 0.45, hz: 400 })).toEqual({ weakMagnitude: 0.45, strongMagnitude: 0 });
    expect(motors({ ms: 500, strength: 0.75, hz: [170, 70] })).toEqual({ weakMagnitude: 0.75, strongMagnitude: 0.75 });
  });
});
