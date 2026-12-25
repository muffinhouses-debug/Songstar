/* Putting the controllers in order: everyone presses a shoulder button in turn, the first one becomes player 1.
   While this is open, controllers do nothing else. */
import { createSignal } from '../store';
import { isShoulder } from './commands';
import { cancelHold, pads, rumble, swapPads, type Button } from './pads';

/** Long enough to see who ended up where. */
const CLOSE_MS = 1200;

/** Ids of the controllers that have pressed, in order; null while closed. */
let done: string[] | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;
export const orderSignal = createSignal('order');

export const orderOpen = () => done !== null;
/** The player whose turn it is to press, or null once every controller has its place. */
export const nextSeat = () => (done && pads.some((p) => !done!.includes(p.id)) ? done.length : null);
export const hasPlace = (id: string) => !!done?.includes(id);

export function openOrder() {
  clearTimeout(closing);
  done = [];
  orderSignal.emit();
}

export function closeOrder() {
  if (!done) return;
  clearTimeout(closing);
  done = null;
  orderSignal.emit();
}

/** Returns the seat the press led to, if it gave the controller its place. */
export function orderPress(seat: number, button: Button, held: boolean): number | null {
  const pad = pads.find((p) => p.seat === seat);
  if (!done || !pad || held) return null;
  /* the rest of this press must not reach the game once this is closed */
  cancelHold(seat, button);
  if (button === 'east') closeOrder();
  if (!done || !isShoulder(button) || done.includes(pad.id)) return null;
  const to = done.length;
  done.push(pad.id);
  swapPads(seat, to);
  rumble(to, 'here');
  if (nextSeat() === null) closing = setTimeout(() => nextSeat() === null && closeOrder(), CLOSE_MS);
  orderSignal.emit();
  return to;
}
