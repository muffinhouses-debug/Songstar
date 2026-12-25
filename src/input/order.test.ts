import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeOrder, nextSeat, openOrder, orderOpen, orderPress } from './order';
import { addPad, feed, listeners, pads, removePad, swapPads } from './pads';
import { resetSeats } from './seats';

const add = (id: string) => addPad({ id, name: id, kind: 'other', pulse: () => {} });
const order = () => Object.fromEntries(pads.map((p) => [p.id, p.seat]));
const press = (id: string, button: 'shoulder' | 'east' = 'shoulder') => {
  const pad = pads.find((p) => p.id === id)!;
  feed(pad, { buttons: new Set([button]), x: 0, y: 0 });
  feed(pad, { buttons: new Set(), x: 0, y: 0 });
};

describe('controller order', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    ['a', 'b', 'c'].forEach(add);
    listeners.add(orderPress);
  });
  afterEach(() => {
    closeOrder();
    listeners.clear();
    [...pads].forEach(removePad);
    resetSeats([]);
    vi.useRealTimers();
  });

  it('seats controllers in the order they press, then closes', () => {
    openOrder();
    press('c');
    press('c');
    expect(nextSeat()).toBe(1);
    press('a');
    press('b');
    expect(order()).toEqual({ c: 0, a: 1, b: 2 });
    expect(orderOpen()).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(orderOpen()).toBe(false);
  });

  it('closes early on accept and keeps what was chosen', () => {
    openOrder();
    press('b');
    press('a', 'east');
    expect(orderOpen()).toBe(false);
    expect(order()).toEqual({ b: 0, a: 1, c: 2 });
  });

  it('can give a controller to someone without one, and remembers it after a dropout', () => {
    swapPads(0, 3);
    expect(order()).toEqual({ b: 1, c: 2, a: 3 });
    removePad(pads.find((p) => p.id === 'a')!);
    swapPads(3, 1);
    add('a');
    expect(order()).toEqual({ a: 1, c: 2, b: 3 });
  });
});
