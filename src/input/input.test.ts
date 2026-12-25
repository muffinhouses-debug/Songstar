import { afterEach, describe, expect, it, vi } from 'vitest';
import type { State } from '../types';
import { choosers, command, yearCommand } from './commands';
import { initGamepads, isJoycon, padName, readGamepad } from './gamepad';
import { parseColor, parseReport } from './joycon';
import { listeners, pads } from './pads';
import { pickSeat } from './seats';

/* report 0x30 without the id: [timer, battery, right, shared, left, left stick ×3, right stick ×3] */
function report({ right = 0, shared = 0, left = 0, x = 2048, y = 2048 }) {
  const stick = [x & 0xff, ((x >> 8) & 0x0f) | ((y & 0x0f) << 4), y >> 4];
  return new DataView(new Uint8Array([0, 0, right, shared, left, ...stick, ...stick]).buffer);
}

describe('Joy-Con report, held sideways', () => {
  it('names face buttons by position', () => {
    expect([...parseReport(report({ right: 0x08 }), 'right', false).buttons]).toEqual(['south']);
    expect([...parseReport(report({ right: 0x01 }), 'right', false).buttons]).toEqual(['north']);
    expect([...parseReport(report({ left: 0x08 }), 'left', false).buttons]).toEqual(['south']);
    expect([...parseReport(report({ left: 0x04 }), 'left', false).buttons]).toEqual(['north']);
  });

  it('reads only SL and SR as shoulder buttons', () => {
    expect([...parseReport(report({ right: 0xf0 }), 'right', false).buttons].sort()).toEqual(['sl', 'sr']);
    expect([...parseReport(report({ left: 0x20 }), 'left', false).buttons]).toEqual(['sl']);
    expect(parseReport(report({ left: 0xc0 }), 'left', false).buttons.size).toBe(0);
    expect(parseReport(report({ right: 0xf0 }), 'left', false).buttons.size).toBe(0);
  });

  it('turns the stick with the grip', () => {
    /* pushed toward the unrotated top: that is left on the left Joy-Con and right on the right one */
    const up = report({ y: 3600 });
    expect(parseReport(up, 'left', false).x).toBe(-1);
    expect(parseReport(up, 'right', false).x).toBe(1);
  });
});

describe('Joy-Con report, held upright', () => {
  it('names face buttons by position', () => {
    const right = (bit: number) => [...parseReport(report({ right: bit }), 'right', true).buttons];
    const left = (bit: number) => [...parseReport(report({ left: bit }), 'left', true).buttons];
    /* B, A, X, Y and down, right, up, left */
    expect([0x04, 0x08, 0x02, 0x01].flatMap(right)).toEqual(['south', 'east', 'north', 'west']);
    expect([0x01, 0x04, 0x02, 0x08].flatMap(left)).toEqual(['south', 'east', 'north', 'west']);
    expect(right(0xc0)).toEqual(['shoulder']);
    expect(left(0xc0)).toEqual(['shoulder']);
  });

  it('takes the stick as it is', () => {
    expect(parseReport(report({ y: 3600 }), 'left', true)).toMatchObject({ x: 0, y: 1 });
    expect(parseReport(report({ x: 3600 }), 'right', true)).toMatchObject({ x: 1, y: 0 });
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
      phase: 'play', cur: 0, slot: null, locked: false, chal: [], placing: null, cursor: null, pool: [song(1990), song(2000)],
      players: [{ cards: [0], chips: 1 }, { cards: [1], chips: 1 }, { cards: [1], chips: 0 }],
      ...over,
    }) as unknown as State;

  it('gives a controller to one player only', () => {
    expect(command(game({ cur: 2, slot: 0 }), 0, 'east', false)).toBeNull();
    expect(command(game({ cur: 2, slot: 0 }), 2, 'east', false)).toEqual({ kind: 'play', act: 'lock' });
    /* a fourth controller among three players */
    expect(command(game({ slot: 0 }), 3, 'north', false)).toBeNull();
  });

  it('lets one player per controller choose a character at the same time', () => {
    const sel = (i: number, ready: boolean[]) => ({ i, ready });
    expect(choosers(sel(0, [false, false, false]), [0, 1, 2])).toEqual([0, 1, 2]);
    expect(choosers(sel(0, [false, true, false]), [0, 1, 2])).toEqual([0, 2]);
    /* whoever has no controller waits for the mouse */
    expect(choosers(sel(0, [false, false, false]), [0, 1])).toEqual([0, 1]);
    /* without controllers it is one after the other */
    expect(choosers(sel(1, [false, false, false]), [])).toEqual([1]);
  });

  it('shows whose controller it is in the character select', () => {
    const select = (ready: boolean[]) => ({ phase: 'select', roster: [{}, {}, {}], sel: { i: 0, ready } }) as unknown as State;
    expect(command(select([false, false, false]), 1, 'shoulder', false)).toEqual({ kind: 'spotlight', player: 1 });
    expect(command(select([true, true, true]), 0, 'sl', false)).toEqual({ kind: 'spotlight', player: 0 });
    expect(command(select([false, false, false]), 3, 'shoulder', false)).toBeNull();
    expect(command(select([false, false, false]), 0, 'shoulder', true)).toBeNull();
  });

  it('leaves the shared actions to player 1, or whoever stands in', () => {
    const select = { phase: 'select', roster: [{}, {}], sel: { i: 0, ready: [true, true] } } as unknown as State;
    const shared = [
      [game({ phase: 'setup' }), 'east', false], [select, 'east', false], [game({ phase: 'end' }), 'east', true],
      [game({ phase: 'draw' }), 'east', false], [game({ phase: 'draw' }), 'start', false], [game(), 'start', false],
    ] as const;
    for (const [S, button, held] of shared) {
      expect(command(S, 0, button, held)).not.toBeNull();
      expect(command(S, 1, button, held)).toBeNull();
      expect(command(S, 1, button, held, true)).not.toBeNull();
    }
  });

  it('lets spare controllers join, and player 1 finish for those without one', () => {
    const select = (ready: boolean[]) => ({ phase: 'select', roster: [{}, {}], sel: { i: 0, ready } }) as unknown as State;
    expect(command(select([false, false]), 2, 'east', false)).toEqual({ kind: 'join', player: 2 });
    expect(command(select([true, true]), 2, 'east', false)).toEqual({ kind: 'join', player: 2 });
    expect(command(select([true, false]), 0, 'east', false)).toEqual({ kind: 'allready' });
    expect(command(select([false, true]), 1, 'east', false)).toBeNull();
  });

  it('opens the menu for player 1 only, by holding start', () => {
    for (const phase of ['select', 'play', 'reveal', 'draw', 'end'] as const) {
      const S = game({ phase, sel: { i: 0, ready: [false, false] }, roster: [{}, {}] as State['roster'] });
      expect(command(S, 0, 'start', true)).toEqual({ kind: 'menu' });
      expect(command(S, 1, 'start', true)).toBeNull();
    }
  });

  it('lets every controller correct the year of a revealed song', () => {
    for (const me of [0, 1, 2]) expect(command(game({ phase: 'reveal' }), me, 'south', false)).toEqual({ kind: 'year', player: me });
    expect(command(game({ phase: 'draw', flipped: true, mystery: 0 }), 1, 'south', false)).toEqual({ kind: 'year', player: 1 });
    expect(command(game({ phase: 'draw', flipped: false, mystery: 0 }), 1, 'south', false)).toBeNull();
    expect(yearCommand('down', false)).toEqual({ kind: 'step', by: -10 });
    expect(yearCommand('shoulder', false)).toEqual({ kind: 'card' });
    /* holding the button that opened it must not close it */
    expect(yearCommand('south', true)).toBeNull();
  });

  it('lets player 1 go on after the reveal of someone without a controller', () => {
    const S = game({ phase: 'reveal', cur: 1 });
    expect(command(S, 0, 'east', false)).toBeNull();
    expect(command(S, 0, 'east', false, true, true)).toEqual({ kind: 'play', act: 'next' });
  });

  it('skips a song that cannot be played', () => {
    expect(command(game({ aerr: true, slot: 0 }), 0, 'east', false)).toEqual({ kind: 'play', act: 'skipfree' });
    expect(command(game({ phase: 'draw', aerr: true }), 0, 'east', false)).toEqual({ kind: 'play', act: 'draw' });
  });

  it('steps through names with up and down until the player is ready', () => {
    const select = (ready: boolean[]) => ({ phase: 'select', roster: [{}, {}], sel: { i: 0, ready } }) as unknown as State;
    expect(command(select([false, false]), 1, 'down', false)).toEqual({ kind: 'name', player: 1, dir: 1 });
    expect(command(select([false, false]), 1, 'up', false)).toEqual({ kind: 'name', player: 1, dir: -1 });
    expect(command(select([false, true]), 1, 'up', false)).toBeNull();
  });

  it('takes back "Bereit" with the bottom button', () => {
    const select = (ready: boolean[]) => ({ phase: 'select', roster: [{}, {}], sel: { i: 0, ready } }) as unknown as State;
    expect(command(select([true, true]), 1, 'south', false)).toEqual({ kind: 'unready', player: 1 });
    expect(command(select([true, false]), 1, 'south', false)).toBeNull();
  });

  it('lets only the active player choose and lock', () => {
    expect(command(game(), 0, 'right', false)).toEqual({ kind: 'play', act: 'slot', i: 0 });
    /* the stick goes from gap to gap and stops at the ends; from a clicked card it goes to the gap beside it */
    expect(command(game({ slot: 0 }), 0, 'right', false)).toEqual({ kind: 'play', act: 'slot', i: 1 });
    expect(command(game({ slot: 1 }), 0, 'left', false)).toEqual({ kind: 'play', act: 'slot', i: 0 });
    expect(command(game({ slot: 0 }), 0, 'left', false)).toEqual({ kind: 'play', act: 'slot', i: 0 });
    expect(command(game({ slot: null, peek: 0 }), 0, 'right', false)).toEqual({ kind: 'play', act: 'slot', i: 1 });
    expect(command(game({ slot: null, peek: 0 }), 0, 'left', false)).toEqual({ kind: 'play', act: 'slot', i: 0 });
    expect(command(game({ slot: null, peek: 0 }), 0, 'east', false)).toBeNull();
    expect(command(game(), 1, 'right', false)).toBeNull();
    expect(command(game({ slot: 0 }), 0, 'east', false)).toEqual({ kind: 'play', act: 'lock' });
    expect(command(game({ slot: 0 }), 1, 'east', false)).toBeNull();
  });

  it('leaves the active player nothing to do after the login', () => {
    const locked = game({ slot: 0, locked: true });
    for (const button of ['east', 'right'] as const) expect(command(locked, 0, button, false)).toBeNull();
  });

  it('lets others call HITSTER! and place their card', () => {
    expect(command(game({ slot: 0, locked: true }), 1, 'north', false)).toEqual({ kind: 'play', act: 'hitster', i: 1 });
    const placing = game({ slot: 0, locked: true, placing: 0, chal: [{ pi: 1, slot: null }] });
    expect(command(placing, 1, 'right', false)).toEqual({ kind: 'cursor', i: 1 });
    expect(command(placing, 0, 'east', false)).toBeNull();
    expect(command({ ...placing, cursor: 1 }, 1, 'east', false)).toEqual({ kind: 'play', act: 'slot', i: 1 });
  });

  it('leaves the game settings to the menu navigation, apart from the menu itself', () => {
    const lobby = game({ phase: 'lobby' });
    for (const button of ['east', 'south', 'west', 'north', 'left', 'right', 'up', 'down', 'shoulder', 'start'] as const)
      for (const seat of [0, 1]) expect(command(lobby, seat, button, false)).toBeNull();
    expect(command(lobby, 0, 'start', true)).toEqual({ kind: 'menu' });
  });

  it('calls HITSTER! with every shoulder button, and nothing else', () => {
    for (const button of ['sl', 'sr', 'shoulder'] as const) {
      expect(command(game({ slot: 0, locked: true }), 1, button, false)).toEqual({ kind: 'play', act: 'hitster', i: 1 });
      expect(command(game({ slot: 0, locked: true }), 1, button, true)).toBeNull();
      expect(command(game({ slot: 0 }), 1, button, false)).toBeNull();
      for (const phase of ['setup', 'draw', 'reveal', 'end'] as const) expect(command(game({ phase, slot: 0 }), 1, button, false)).toBeNull();
    }
  });

  it('needs a long press to spend chips', () => {
    expect(command(game(), 0, 'south', false)).toBeNull();
    expect(command(game(), 0, 'west', true)).toBeNull();
    expect(command(game(), 0, 'south', true)).toEqual({ kind: 'play', act: 'skip' });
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

const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
const pressed = (...on: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i) }));
const gamepad = (id = XBOX, index = 0) => ({ id, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: pressed() });

describe('gamepads', () => {
  it('reads face buttons, stick and d-pad', () => {
    const read = (axes: number[], ...on: number[]) => readGamepad({ axes, buttons: pressed(...on) } as unknown as Gamepad);
    expect([...read([0, 0], 0, 3).buttons]).toEqual(['south', 'north']);
    expect([...read([0, 0], 4, 7).buttons]).toEqual(['shoulder']);
    expect(read([0.8, -0.6])).toMatchObject({ x: 0.8, y: 0.6 });
    expect(read([0.1, 0], 14)).toMatchObject({ x: -1 });
  });

  it('leaves Joy-Cons to WebHID', () => {
    expect(isJoycon('Joy-Con (L) (STANDARD GAMEPAD Vendor: 057e Product: 2006)')).toBe(true);
    expect(isJoycon('057e-2007-Wireless Gamepad')).toBe(true);
    expect(isJoycon('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe(false);
  });

  it('names controllers', () => {
    expect(padName(XBOX)).toBe('Xbox-Controller');
    expect(padName('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('PlayStation-Controller');
    expect(padName('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('Switch Pro Controller');
    expect(padName('8BitDo SN30 (Vendor: 2dc8 Product: 6101)')).toBe('8BitDo SN30');
    expect(padName('2dc8-6101-8BitDo SN30')).toBe('8BitDo SN30');
  });

  describe('connected', () => {
    afterEach(() => {
      listeners.clear();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it('joins on the first press, then plays, holds, repeats and leaves cleanly', () => {
      vi.useFakeTimers();
      const on: Record<string, (e?: unknown) => void> = {};
      const target = { addEventListener: (type: string, f: () => void) => (on[type] = f) };
      let frame = () => {};
      const [a, b] = [gamepad(), gamepad(XBOX, 1)];
      vi.stubGlobal('navigator', { getGamepads: () => [a, b] });
      vi.stubGlobal('window', target);
      vi.stubGlobal('document', { ...target, hidden: false });
      vi.stubGlobal('requestAnimationFrame', (f: () => void) => (frame = f));
      const log: string[] = [];
      listeners.add((seat, button, held) => log.push(`${seat} ${button}${held ? ' held' : ''}`));

      initGamepads();
      frame();
      expect(pads).toHaveLength(0);

      b.buttons = pressed(0);
      frame();
      a.buttons = pressed(0);
      frame();
      vi.advanceTimersByTime(1000);
      expect(pads.map((p) => p.id)).toEqual([XBOX + '#1', XBOX + '#0']);
      expect(log).toEqual([]);

      a.buttons = pressed();
      frame();
      a.buttons = pressed(2);
      frame();
      vi.advanceTimersByTime(750);
      expect(log.splice(0)).toEqual(['1 west', '1 west held']);

      a.buttons = pressed(15);
      frame();
      vi.advanceTimersByTime(400);
      expect(log.splice(0)).toEqual(['1 right', '1 right']);

      on.gamepaddisconnected({ gamepad: a });
      vi.advanceTimersByTime(2000);
      expect(log).toEqual([]);
      expect(pads).toHaveLength(1);
    });
  });
});
