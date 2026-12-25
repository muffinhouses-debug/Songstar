import { expect, it, vi } from 'vitest';
import { nearest } from './nav';
import { addPad, feed, listeners, release } from './pads';

/* the real player needs a browser */
vi.mock('../audio/player', () => ({ isCurrent: () => false, position: () => 0, syncLevel: () => {} }));

const box = (left: number, top: number, width = 100) => ({ left, top, right: left + width, bottom: top + 40 });

it('moves to the closest button, sideways only within the row', () => {
  /* 0 1 2 in a row, 3 a wide one below, 4 below that on the right */
  const all = [box(0, 0), box(110, 0), box(220, 0), box(0, 60, 320), box(220, 120)];
  expect(nearest(all[0], all, 'right')).toBe(1);
  expect(nearest(all[2], all, 'right')).toBe(-1);
  expect(nearest(all[2], all, 'down')).toBe(3);
  expect(nearest(all[3], all, 'up')).toBe(1);
  expect(nearest(all[3], all, 'right')).toBe(-1);
  expect(nearest(all[3], all, 'down')).toBe(4);
});

it('tells a short press of start from a long one', () => {
  vi.useFakeTimers();
  const seen: boolean[] = [];
  listeners.add((_, button, held) => void (button === 'start' && seen.push(held)));
  const pad = addPad({ id: 'x', name: 'x', kind: 'xbox', pulse: () => {} });
  const press = () => feed(pad, { buttons: new Set(['start']), x: 0, y: 0 });
  const letGo = () => feed(pad, { buttons: new Set(), x: 0, y: 0 });
  press();
  expect(seen).toEqual([]);
  letGo();
  expect(seen).toEqual([false]);
  press();
  vi.advanceTimersByTime(1000);
  letGo();
  expect(seen).toEqual([false, true]);
  /* a lost connection is not a press */
  press();
  release(pad);
  expect(seen).toEqual([false, true]);
  vi.useRealTimers();
});
