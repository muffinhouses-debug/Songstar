import { describe, expect, it } from 'vitest';
import type { State } from '../types';
import { command, playersOf } from './commands';
import { parseColor, parseReport } from './joycon';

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

  it('reads only SL and SR as shoulder buttons', () => {
    expect([...parseReport(report({ right: 0xf0 }), 'right').buttons].sort()).toEqual(['sl', 'sr']);
    expect([...parseReport(report({ left: 0x20 }), 'left').buttons]).toEqual(['sl']);
    expect(parseReport(report({ left: 0xc0 }), 'left').buttons.size).toBe(0);
    expect(parseReport(report({ right: 0xf0 }), 'left').buttons.size).toBe(0);
  });

  it('turns the stick with the grip', () => {
    /* pushed toward the unrotated top: that is left on the left Joy-Con and right on the right one */
    const up = report({ y: 3600 });
    expect(parseReport(up, 'left').x).toBe(-1);
    expect(parseReport(up, 'right').x).toBe(1);
  });
});

describe('Joy-Con colour', () => {
  /* [timer, battery, buttons ×3, sticks ×6, vibration, ack, subcommand, address ×4, length, data …] */
  const reply = (subcommand: number, address: number) =>
    new DataView(new Uint8Array([...Array(12).fill(0), 0x90, subcommand, address & 0xff, address >> 8, 0, 0, 3, 0xe6, 0xff, 0x00]).buffer);

  it('reads the shell colour', () => {
    expect(parseColor(reply(0x10, 0x6050))).toBe('#e6ff00');
  });

  it('ignores other replies', () => {
    expect(parseColor(reply(0x30, 0x6050))).toBeNull();
    expect(parseColor(reply(0x10, 0x603d))).toBeNull();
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

  it('calls HITSTER! with SL and SR too, and nothing else', () => {
    for (const button of ['sl', 'sr'] as const) {
      expect(command(game({ slot: 0 }), 1, 2, button, false)).toEqual({ kind: 'play', act: 'hitster', i: 1 });
      expect(command(game({ slot: 0 }), 1, 2, button, true)).toBeNull();
      expect(command(game(), 1, 2, button, false)).toBeNull();
      for (const phase of ['setup', 'draw', 'reveal', 'end'] as const) expect(command(game({ phase, slot: 0 }), 1, 2, button, false)).toBeNull();
    }
  });

  it('needs a long press to spend chips', () => {
    expect(command(game(), 0, 2, 'west', false)).toBeNull();
    expect(command(game(), 0, 2, 'west', true)).toEqual({ kind: 'play', act: 'buy' });
    expect(command(game(), 0, 2, 'east', true)).toEqual({ kind: 'play', act: 'skip' });
  });
});
