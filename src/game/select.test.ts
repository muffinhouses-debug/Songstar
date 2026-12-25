import { beforeEach, describe, expect, it, vi } from 'vitest';
import { S } from '../store';
import { addPad, pads, removePad } from '../input/pads';
import { pickChar, removePlayer, setAllReady, setReady } from './actions';

/* the real player needs a browser */
vi.mock('../audio/player', () => ({ isCurrent: () => false, position: () => 0, syncLevel: () => {} }));

describe('character select', () => {
  beforeEach(() => {
    S.phase = 'select';
    S.sfx = false;
    S.roster = [{ name: 'A', char: 'disco' }, { name: 'B', char: 'dj' }];
    S.sel = { i: 0, ready: [false, false] };
  });
  const chars = () => S.roster.map((r) => r.char);

  it('takes a free character', () => {
    pickChar('robo');
    expect(chars()).toEqual(['robo', 'dj']);
  });

  it('leaves another player alone, even before they are ready', () => {
    pickChar('dj');
    expect(chars()).toEqual(['disco', 'dj']);
  });

  it('lets a controller pick and get ready without moving the mouse to its player', () => {
    pickChar('robo', 1);
    expect(chars()).toEqual(['disco', 'robo']);
    setReady(1, true);
    expect(S.sel).toMatchObject({ i: 0, ready: [false, true] });
  });

  it('moves the mouse on once its player is ready', () => {
    setReady(0, true);
    expect(S.sel!.i).toBe(1);
  });

  it('gets everyone ready at once and keeps the characters', () => {
    setReady(1, true);
    setAllReady();
    expect(S.sel!.ready).toEqual([true, true]);
    expect(chars()).toEqual(['disco', 'dj']);
  });

  it('leaves everyone their controller when a player is removed', () => {
    S.roster.push({ name: 'C', char: 'queen' });
    S.sel!.ready.push(false);
    const [a, b, c] = ['a', 'b', 'c'].map((id) => addPad({ id, name: id, kind: 'xbox', pulse: () => {} }));
    removePlayer(0);
    expect(S.roster.map((r) => r.name)).toEqual(['B', 'C']);
    expect([a.seat, b.seat, c.seat]).toEqual([2, 0, 1]);
    [...pads].forEach(removePad);
  });
});
