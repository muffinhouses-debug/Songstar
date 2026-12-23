/* Joy-Con (Switch 1) over WebHID, so left and right stay two separate controllers.
   Protocol: https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering */
import { createSignal } from '../store';

export type Button = 'south' | 'east' | 'north' | 'west' | 'start' | 'sl' | 'sr' | 'left' | 'right' | 'up' | 'down';
export type Side = 'left' | 'right';

export interface Report {
  buttons: Set<Button>;
  /** -1 … 1 with the Joy-Con held sideways, rail up. */
  x: number;
  y: number;
}

/* Face buttons are named by where they are when held sideways. SL and SR on the rail are the
   shoulder buttons then; L/ZL and R/ZR sit at the side and are deliberately ignored. */
const BITS: Record<Side, { byte: number; map: [number, Button][] }[]> = {
  left: [
    { byte: 4, map: [[0x08, 'south'], [0x01, 'east'], [0x04, 'north'], [0x02, 'west'], [0x20, 'sl'], [0x10, 'sr']] },
    { byte: 3, map: [[0x01, 'start']] },
  ],
  right: [
    { byte: 2, map: [[0x08, 'south'], [0x02, 'east'], [0x01, 'north'], [0x04, 'west'], [0x20, 'sl'], [0x10, 'sr']] },
    { byte: 3, map: [[0x02, 'start']] },
  ],
};

const COLOR_ADDRESS = 0x6050;

/** Input report 0x30, without the report id. */
export function parseReport(d: DataView, side: Side): Report {
  const buttons = new Set<Button>();
  for (const { byte, map } of BITS[side]) for (const [bit, name] of map) if (d.getUint8(byte) & bit) buttons.add(name);
  const o = side === 'left' ? 5 : 8;
  const rawX = d.getUint8(o) | ((d.getUint8(o + 1) & 0x0f) << 8);
  const rawY = (d.getUint8(o + 1) >> 4) | (d.getUint8(o + 2) << 4);
  const axis = (v: number) => Math.max(-1, Math.min(1, (v - 2048) / 1300));
  const [x, y] = [axis(rawX), axis(rawY)];
  return side === 'left' ? { buttons, x: -y, y: x } : { buttons, x: y, y: -x };
}

/** Shell colour from a reply to a flash read (input report 0x21, without the report id); null if it is any other reply. */
export function parseColor(d: DataView): string | null {
  if (d.byteLength < 22 || d.getUint8(13) !== 0x10 || d.getUint32(14, true) !== COLOR_ADDRESS) return null;
  return '#' + [19, 20, 21].map((i) => d.getUint8(i).toString(16).padStart(2, '0')).join('');
}

export interface Pad {
  device: any;
  side: Side;
  /** Shell colour as #rrggbb, null until the Joy-Con has answered. */
  color: string | null;
  held: Set<Button>;
  x: number;
  y: number;
}

export const pads: Pad[] = [];
export const padSignal = createSignal();
type Listener = (pad: number, button: Button, held: boolean) => void;
export const listeners = new Set<Listener>();

export const supported = () => 'hid' in navigator;
const VENDOR = 0x057e;
const SIDES: Record<number, Side> = { 0x2006: 'left', 0x2007: 'right' };
const HOLD_MS = 700;

let counter = 0;
const NEUTRAL = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40];

const send = (p: Pad, subcommand: number, args: number[], rumble = NEUTRAL) =>
  p.device.sendReport(0x01, new Uint8Array([counter++ & 0x0f, ...rumble, subcommand, ...args])).catch(() => {});

export function rumble(index: number, times = 1) {
  const p = pads[index];
  if (!p) return;
  const buzz = [0x28, 0x88, 0x60, 0x61, 0x28, 0x88, 0x60, 0x61];
  for (let i = 0; i < times; i++) {
    setTimeout(() => p.device.sendReport(0x10, new Uint8Array([counter++ & 0x0f, ...buzz])).catch(() => {}), i * 220);
    setTimeout(() => p.device.sendReport(0x10, new Uint8Array([counter++ & 0x0f, ...NEUTRAL])).catch(() => {}), i * 220 + 120);
  }
}

const emitButton = (pad: Pad, button: Button, held: boolean) => listeners.forEach((f) => f(pads.indexOf(pad), button, held));

function onReport(pad: Pad) {
  const timers = new Map<Button, ReturnType<typeof setTimeout>>();
  let stick: Button | null = null;
  let repeat: ReturnType<typeof setInterval> | undefined;
  return (e: any) => {
    if (e.reportId === 0x21) {
      const color = parseColor(e.data);
      if (color && color !== pad.color) {
        pad.color = color;
        padSignal.emit();
      }
      return;
    }
    if (e.reportId !== 0x30) return;
    const r = parseReport(e.data, pad.side);
    const changed = r.buttons.size !== pad.held.size || [...r.buttons].some((b) => !pad.held.has(b)) || Math.abs(r.x - pad.x) > 0.15 || Math.abs(r.y - pad.y) > 0.15;
    for (const b of r.buttons)
      if (!pad.held.has(b)) {
        emitButton(pad, b, false);
        timers.set(b, setTimeout(() => emitButton(pad, b, true), HOLD_MS));
      }
    for (const b of pad.held) if (!r.buttons.has(b)) clearTimeout(timers.get(b));
    pad.held = r.buttons;
    pad.x = r.x;
    pad.y = r.y;
    /* one step per push of the stick, repeating while it stays there */
    const dir: Button | null =
      Math.max(Math.abs(r.x), Math.abs(r.y)) < 0.5 ? null
      : Math.abs(r.x) > Math.abs(r.y) ? (r.x > 0 ? 'right' : 'left')
      : r.y > 0 ? 'up' : 'down';
    if (dir !== stick) {
      clearInterval(repeat);
      stick = dir;
      if (dir) {
        emitButton(pad, dir, false);
        repeat = setInterval(() => (pad.device.opened ? emitButton(pad, dir, false) : clearInterval(repeat)), 350);
      }
    }
    if (changed) padSignal.emit();
  };
}

function lights() {
  pads.forEach((p, i) => send(p, 0x30, [1 << (i % 4)]));
}

/** Asks for the shell colour; replies get lost over Bluetooth now and then, so it asks again. */
async function readColor(pad: Pad) {
  for (let i = 0; i < 5 && !pad.color && pad.device.opened; i++) {
    await send(pad, 0x10, [COLOR_ADDRESS & 0xff, COLOR_ADDRESS >> 8, 0, 0, 3]);
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function add(device: any) {
  const side = SIDES[device.productId];
  if (device.vendorId !== VENDOR || !side || pads.some((p) => p.device === device)) return;
  if (!device.opened) await device.open();
  const pad: Pad = { device, side, color: null, held: new Set(), x: 0, y: 0 };
  pads.push(pad);
  device.addEventListener('inputreport', onReport(pad));
  await send(pad, 0x03, [0x30]); /* full reports with buttons and sticks */
  await send(pad, 0x48, [0x01]); /* vibration on */
  lights();
  padSignal.emit();
  void readColor(pad);
}

/** Opens the browser's device chooser; must be called from a click. */
export async function connect() {
  const devices = await (navigator as any).hid.requestDevice({ filters: Object.keys(SIDES).map((p) => ({ vendorId: VENDOR, productId: Number(p) })) });
  for (const d of devices) await add(d);
}

/** Reattaches controllers this site was allowed to use before. */
export async function initControllers() {
  if (!supported()) return;
  const hid = (navigator as any).hid;
  hid.addEventListener('connect', (e: any) => add(e.device).catch(() => {}));
  hid.addEventListener('disconnect', (e: any) => {
    const i = pads.findIndex((p) => p.device === e.device);
    if (i >= 0) pads.splice(i, 1);
    lights();
    padSignal.emit();
  });
  for (const d of await hid.getDevices()) await add(d).catch(() => {});
}
