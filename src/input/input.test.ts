import { describe, expect, it } from 'vitest';
import type { State } from '../types';
import { command, playersOf } from './commands';
import { parseReport } from './joycon';
import { pickSeat } from './seats';

/* report 0x30 without the id: [timer, battery, right, shared, left, left stick ×3, right stick ×3] */
function report({ right = 0, shared = 0, left = 0, x = 2048, y = 2048 }) {
  const stick = [x & 0xff, ((x >> 8) & 0x0f) | ((y & 0x0f) << 4), y >> 4];
  return new DataView(new Uint8Array([0, 0, right, shared, left, ...stick, ...stick]).buffer);
}

describe('Joy-Con report, held sideways', () => {
  it('names face buttons by position', () => {
    expect([...parseReport(report({ right: 0x08 }), 'right').buttons]).toEqual(['south']);
    expect([...parseReport(report({ right: 0x01 }), 'right').buttons]).toEqual(['north']);
    expect([...parseReport(report({ left: 0x08 }), 'left').buttons]).toEqual(['south']);
    expect([...parseReport(report({ left: 0x04 }), 'left').buttons]).toEqual(['north']);
  });

  it('ignores the shoulder buttons', () => {
    expect(parseReport(report({ right: 0xf0, left: 0xf0 }), 'right').buttons.size).toBe(0);
    expect(parseReport(report({ right: 0xf0, left: 0xf0 }), 'left').buttons.size).toBe(0);
  });

  it('turns the stick with the grip', () => {
    /* pushed toward the unrotated top: that is left on the left Joy-Con and right on the right one */
    const up = report({ y: 3600 });
    expect(parseReport(up, 'left').x).toBe(-1);
    expect(parseReport(up, 'right').x).toBe(1);
  });
});

describe('commands', () => {
  const song = (y: number) => ({ t: '', a: '', y, u: null, w: [], pl: '' });
  const game = (over: Partial<State> = {}) =>
    ({
      phase: 'play', cur: 0, slot: null, chal: [], placing: null, cursor: null, pool: [song(1990), song(2000)],
      players: [{ cards: [0], chips: 1 }, { cards: [1], chips: 1 }, { cards: [1], chips: 0 }],
      ...over,
    }) as unknown as State;

  it('shares two controllers between three players', () => {
    expect(playersOf(0, 2, 3)).toEqual([0, 2]);
    expect(playersOf(1, 2, 3)).toEqual([1]);
  });

  it('lets only the active player choose and lock', () => {
    expect(command(game(), 0, 2, 'right', false)).toEqual({ kind: 'play', act: 'slot', i: 0 });
    expect(command(game({ slot: 0 }), 0, 2, 'right', false)).toEqual({ kind: 'play', act: 'slot', i: 1 });
    expect(command(game(), 1, 2, 'right', false)).toBeNull();
    expect(command(game({ slot: 0 }), 0, 2, 'south', false)).toEqual({ kind: 'play', act: 'lock' });
    expect(command(game({ slot: 0 }), 1, 2, 'south', false)).toBeNull();
  });

  it('lets others call HITSTER! and place their card', () => {
    expect(command(game({ slot: 0 }), 1, 2, 'north', false)).toEqual({ kind: 'play', act: 'hitster', i: 1 });
    const placing = game({ slot: 0, placing: 0, chal: [{ pi: 1, slot: null }] });
    expect(command(placing, 1, 2, 'right', false)).toEqual({ kind: 'cursor', i: 1 });
    expect(command(placing, 0, 2, 'south', false)).toBeNull();
    expect(command({ ...placing, cursor: 1 }, 1, 2, 'south', false)).toEqual({ kind: 'play', act: 'slot', i: 1 });
  });

  it('needs a long press to spend chips', () => {
    expect(command(game(), 0, 2, 'west', false)).toBeNull();
    expect(command(game(), 0, 2, 'west', true)).toEqual({ kind: 'play', act: 'buy' });
    expect(command(game(), 0, 2, 'east', true)).toEqual({ kind: 'play', act: 'skip' });
  });
});

describe('seats', () => {
  it('keeps a controller on its remembered seat', () => {
    expect(pickSeat('b', { a: 0, b: 1 }, new Set())).toBe(1);
  });

  it('gives a new controller the lowest free seat, or the next one if its own is taken', () => {
    expect(pickSeat('c', {}, new Set([0, 2]))).toBe(1);
    expect(pickSeat('b', { b: 0 }, new Set([0]))).toBe(1);
  });
});
