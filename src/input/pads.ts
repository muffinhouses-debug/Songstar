/* All connected controllers, whatever they are: presses, long presses, stick steps and seats. */
import { keep } from '../live/keep';
import { createSignal } from '../store';
import { PATTERNS, type Feel, type Pulse } from './haptics';
import { claimSeat, resetSeats, swapSeats } from './seats';

export type Button = 'south' | 'east' | 'north' | 'west' | 'start' | 'sl' | 'sr' | 'shoulder' | 'left' | 'right' | 'up' | 'down';

export type Side = 'left' | 'right';

export type PadKind = 'joycon' | 'xbox' | 'playstation' | 'switchpro' | 'other';

export interface Report {
  /** Face buttons are named by where they are, not by their letter. */
  buttons: Set<Button>;
  /** -1 … 1, up and right are positive. */
  x: number;
  y: number;
}

/** What a kind of controller has to provide. */
export interface Driver {
  /** Identifies the controller across dropouts and reloads, as far as possible. */
  id: string;
  name: string;
  kind: PadKind;
  /** Vibrates once; a new pulse replaces one that is still running. */
  pulse(p: Pulse): void;
  /** Shows the player number on the controller, if it has lights we can set. */
  light?(seat: number): void;
  /** Only for a single Joy-Con. */
  side?: Side;
}

export interface Pad {
  driver: Driver;
  id: string;
  name: string;
  /** Fixed player number, starting at 0. */
  seat: number;
  /** Shell colour as #rrggbb, once a Joy-Con has told it. */
  color?: string;
  /** Only for a single Joy-Con: held upright instead of sideways. */
  upright?: boolean;
  held: Set<Button>;
  x: number;
  y: number;
  timers: Map<Button, ReturnType<typeof setTimeout>>;
  /** Pulses of the running vibration pattern that are still to come. */
  pulses: ReturnType<typeof setTimeout>[];
  stick: Button | null;
  repeat?: ReturnType<typeof setInterval>;
}

export const pads = keep('pads', (): Pad[] => []);
/** Controller 1 runs the shared actions; while it is not connected, the next one stands in. */
export const masterSeat = () => Math.min(...pads.map((p) => p.seat));
export const padSignal = createSignal('pads');
type Listener = (seat: number, button: Button, held: boolean) => void;
export const listeners = keep('pad-listeners', () => new Set<Listener>());

const HOLD_MS = 700;
const REPEAT_MS = 350;

const lights = () => pads.forEach((p) => p.driver.light?.(p.seat));
const emitButton = (pad: Pad, button: Button, held: boolean) => listeners.forEach((f) => f(pad.seat, button, held));

export function addPad(driver: Driver): Pad {
  let id = driver.id;
  while (pads.some((p) => p.id === id)) id += '+';
  const pad: Pad = { driver, id, name: driver.name, seat: claimSeat(id), held: new Set(), x: 0, y: 0, timers: new Map(), pulses: [], stick: null };
  pads.push(pad);
  pads.sort((a, b) => a.seat - b.seat);
  lights();
  padSignal.emit();
  return pad;
}

export function removePad(pad: Pad) {
  release(pad);
  pad.pulses.forEach(clearTimeout);
  const i = pads.indexOf(pad);
  if (i >= 0) pads.splice(i, 1);
  lights();
  padSignal.emit();
}

/** Lets go of everything, so no long press or stick repeat outlives the controller. */
export const release = (pad: Pad) => feed(pad, { buttons: new Set(), x: 0, y: 0 }, true);

/** Takes the current state of a controller and reports what changed. The start button does something else when held,
    so its short press only counts once it is let go; `silent` drops that. */
export function feed(pad: Pad, r: Report, silent = false) {
  const before = pad.held;
  const changed = r.buttons.size !== before.size || [...r.buttons].some((b) => !before.has(b)) || Math.abs(r.x - pad.x) > 0.15 || Math.abs(r.y - pad.y) > 0.15;
  for (const b of before)
    if (!r.buttons.has(b)) {
      clearTimeout(pad.timers.get(b));
      if (pad.timers.delete(b) && b === 'start' && !silent) emitButton(pad, b, false);
    }
  for (const b of r.buttons)
    if (!before.has(b)) {
      /* set first, so that whoever handles the press can cancel the hold */
      pad.timers.set(b, setTimeout(() => {
        pad.timers.delete(b);
        emitButton(pad, b, true);
      }, HOLD_MS));
      if (b !== 'start') emitButton(pad, b, false);
    }
  pad.held = r.buttons;
  /* compared with the last state shown, so slow movements add up instead of getting lost */
  if (changed) {
    pad.x = r.x;
    pad.y = r.y;
  }
  /* one step per push of the stick, repeating while it stays there */
  const dir: Button | null =
    Math.max(Math.abs(r.x), Math.abs(r.y)) < 0.5 ? null
    : Math.abs(r.x) > Math.abs(r.y) ? (r.x > 0 ? 'right' : 'left')
    : r.y > 0 ? 'up' : 'down';
  if (dir !== pad.stick) {
    clearInterval(pad.repeat);
    pad.stick = dir;
    if (dir) {
      emitButton(pad, dir, false);
      pad.repeat = setInterval(() => emitButton(pad, dir, false), REPEAT_MS);
    }
  }
  if (changed) padSignal.emit();
}

/** Plays a vibration pattern; it replaces the one still running. */
export function vibrate(pad: Pad, feel: Feel, pitch = 1) {
  pad.pulses.forEach(clearTimeout);
  let at = 0;
  pad.pulses = (PATTERNS[feel] as Pulse[]).map((p) => {
    const hz: Pulse['hz'] = typeof p.hz === 'number' ? p.hz * pitch : [p.hz[0] * pitch, p.hz[1] * pitch];
    const t = setTimeout(() => pad.driver.pulse({ ...p, hz }), at);
    at += p.ms + (p.pause ?? 0);
    return t;
  });
}

/** The rest of this press does nothing any more. */
export function cancelHold(seat: number, button: Button) {
  const pad = pads.find((p) => p.seat === seat);
  clearTimeout(pad?.timers.get(button));
  pad?.timers.delete(button);
}

export function rumble(seat: number, feel: Feel, pitch = 1) {
  const pad = pads.find((p) => p.seat === seat);
  if (pad) vibrate(pad, feel, pitch);
}

/** Lets two players trade controllers; one of them may have none. */
export function swapPads(a: number, b: number) {
  if (a === b) return;
  swapSeats(a, b);
  for (const p of pads) p.seat = p.seat === a ? b : p.seat === b ? a : p.seat;
  pads.sort((x, y) => x.seat - y.seat);
  lights();
  padSignal.emit();
}

/** Numbers the connected controllers anew, for when other people or controllers join. */
export function renumber() {
  const seats = resetSeats(pads.map((p) => p.id));
  pads.forEach((p, i) => (p.seat = seats[i]));
  lights();
  padSignal.emit();
}
