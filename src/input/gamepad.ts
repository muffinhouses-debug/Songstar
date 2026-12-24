/* Xbox, PlayStation, Switch Pro and other controllers over the Gamepad API. */
import { addPad, feed, padSignal, release, removePad, type Button, type Pad, type PadKind, type Report } from './pads';

type GamepadState = Pick<Gamepad, 'buttons' | 'axes'>;

/* "standard" mapping: https://w3c.github.io/gamepad/#remapping. All shoulder buttons count as one. */
const BUTTONS: [number, Button][] = [[0, 'south'], [1, 'east'], [2, 'west'], [3, 'north'], [8, 'start'], [9, 'start'], [4, 'shoulder'], [5, 'shoulder'], [6, 'shoulder'], [7, 'shoulder']];

/** The d-pad counts as a fully pushed stick. */
export function readGamepad(g: GamepadState): Report {
  const down = (i: number) => (g.buttons[i]?.pressed ? 1 : 0);
  return {
    buttons: new Set(BUTTONS.filter(([i]) => down(i)).map(([, name]) => name)),
    x: down(15) - down(14) || (g.axes[0] ?? 0),
    y: down(12) - down(13) || -(g.axes[1] ?? 0),
  };
}

/** Joy-Cons also show up here, one by one or merged into a pair; joycon.ts handles them. */
export const isJoycon = (id: string) => /joy-?con/i.test(id) || /057e.*(2006|2007|200e)/i.test(id);

export function padKind(id: string): Exclude<PadKind, 'joycon'> {
  if (/dualsense|dualshock|054c/i.test(id)) return 'playstation';
  if (/xbox|xinput|045e/i.test(id)) return 'xbox';
  return /057e.*2009|pro controller/i.test(id) ? 'switchpro' : 'other';
}

const NAMES = { playstation: 'PlayStation-Controller', xbox: 'Xbox-Controller', switchpro: 'Switch Pro Controller' };

export function padName(id: string) {
  const kind = padKind(id);
  if (kind !== 'other') return NAMES[kind];
  /* Chrome: "Name (… Vendor: 1234 Product: 5678)", Firefox: "1234-5678-Name" */
  return id.replace(/\s*\((standard gamepad|vendor:).*$/i, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim() || 'Controller';
}

/** Connected controllers by gamepad index; they join with their first button press. */
const joined = new Map<number, Pad>();

const connected = () => [...navigator.getGamepads()].filter((g): g is Gamepad => !!g?.connected && !isJoycon(g.id));

/** Controllers whose buttons the browser cannot tell apart. */
export const unknownPads = () => ('getGamepads' in navigator ? connected().filter((g) => g.mapping !== 'standard').map((g) => padName(g.id)) : []);

function buzz(index: number, times: number) {
  for (let i = 0; i < times; i++)
    setTimeout(() => {
      const motor = navigator.getGamepads()[index]?.vibrationActuator;
      motor?.playEffect('dual-rumble', { duration: 120, strongMagnitude: 0.7, weakMagnitude: 0.7 }).catch(() => {});
    }, i * 220);
}

function join(g: Gamepad, all: Gamepad[]) {
  /* there is no serial number, so identical controllers are told apart by their order */
  const twin = all.filter((o) => o.id === g.id && o.index < g.index).length;
  const pad = addPad({ id: `${g.id}#${twin}`, name: padName(g.id), kind: padKind(g.id), buzz: (times) => buzz(g.index, times) });
  /* the press that joins must not also do something in the game */
  pad.held = readGamepad(g).buttons;
  joined.set(g.index, pad);
}

let polling = false;

function poll() {
  const all = connected();
  polling = all.length > 0;
  if (!polling) return;
  if (!document.hidden)
    for (const g of all) {
      if (g.mapping !== 'standard') continue;
      const pad = joined.get(g.index);
      if (pad) feed(pad, readGamepad(g));
      else if (g.buttons.some((b) => b.pressed)) join(g, all);
    }
  requestAnimationFrame(poll);
}

export function initGamepads() {
  if (!('getGamepads' in navigator)) return;
  const start = () => {
    if (!polling) poll();
    padSignal.emit();
  };
  window.addEventListener('gamepadconnected', start);
  window.addEventListener('gamepaddisconnected', (e) => {
    const pad = joined.get(e.gamepad.index);
    joined.delete(e.gamepad.index);
    if (pad) removePad(pad);
    else padSignal.emit();
  });
  /* a hidden tab gets no updates, so a pushed stick would repeat forever */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) joined.forEach(release);
  });
  start();
}
