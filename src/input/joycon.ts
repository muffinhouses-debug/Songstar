/* Joy-Con (Switch 1) over WebHID, so left and right stay two separate controllers.
   Protocol: https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering */
import { keep } from '../live/keep';
import type { Pulse } from './haptics';
import { addPad, feed, removePad, padSignal, release, vibrate, type Button, type Pad, type Report, type Side } from './pads';

type Bits = { byte: number; map: [number, Button][] }[];

/* Face buttons are named by where they are, which depends on the grip. SL and SR on the rail are the
   shoulder buttons when held sideways; L/ZL and R/ZR sit at the side then and are deliberately ignored.
   Upright those are at the top and act like the shoulder buttons of other controllers. */
const SIDEWAYS: Record<Side, Bits> = {
  left: [
    { byte: 4, map: [[0x08, 'south'], [0x01, 'east'], [0x04, 'north'], [0x02, 'west'], [0x20, 'sl'], [0x10, 'sr']] },
    { byte: 3, map: [[0x01, 'start']] },
  ],
  right: [
    { byte: 2, map: [[0x08, 'south'], [0x02, 'east'], [0x01, 'north'], [0x04, 'west'], [0x20, 'sl'], [0x10, 'sr']] },
    { byte: 3, map: [[0x02, 'start']] },
  ],
};
const UPRIGHT: Record<Side, Bits> = {
  left: [
    { byte: 4, map: [[0x01, 'south'], [0x04, 'east'], [0x02, 'north'], [0x08, 'west'], [0x20, 'sl'], [0x10, 'sr'], [0x40, 'shoulder'], [0x80, 'shoulder']] },
    { byte: 3, map: [[0x01, 'start']] },
  ],
  right: [
    { byte: 2, map: [[0x04, 'south'], [0x08, 'east'], [0x02, 'north'], [0x01, 'west'], [0x20, 'sl'], [0x10, 'sr'], [0x40, 'shoulder'], [0x80, 'shoulder']] },
    { byte: 3, map: [[0x02, 'start']] },
  ],
};

/** Input report 0x30, without the report id, turned to how the Joy-Con is held: sideways with the rail up, or upright. */
export function parseReport(d: DataView, side: Side, upright: boolean): Report {
  const buttons = new Set<Button>();
  for (const { byte, map } of (upright ? UPRIGHT : SIDEWAYS)[side]) for (const [bit, name] of map) if (d.getUint8(byte) & bit) buttons.add(name);
  const o = side === 'left' ? 5 : 8;
  const rawX = d.getUint8(o) | ((d.getUint8(o + 1) & 0x0f) << 8);
  const rawY = (d.getUint8(o + 1) >> 4) | (d.getUint8(o + 2) << 4);
  const axis = (v: number) => Math.max(-1, Math.min(1, (v - 2048) / 1300));
  const [x, y] = [axis(rawX), axis(rawY)];
  if (upright) return { buttons, x, y };
  return side === 'left' ? { buttons, x: -y, y: x } : { buttons, x: y, y: -x };
}

const COLOR_ADDRESS = 0x6050;

/** Shell colour from a reply to a flash read (input report 0x21, without the report id); null if it is any other reply. */
export function parseColor(d: DataView): string | null {
  if (d.byteLength < 22 || d.getUint8(13) !== 0x10 || d.getUint32(14, true) !== COLOR_ADDRESS) return null;
  return '#' + [19, 20, 21].map((i) => d.getUint8(i).toString(16).padStart(2, '0')).join('');
}

/* how each Joy-Con is held, remembered across reloads */
const GRIPS = 'songstar-joycon-grip';

function grips(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(GRIPS) || '{}') || {};
  } catch {
    return {};
  }
}

/** Switches a Joy-Con between sideways and upright; other controllers have only one way to hold them. */
export function turnGrip(pad: Pad) {
  if (!pad.driver.side) return;
  release(pad); /* the same buttons and stick mean something else from now on */
  pad.upright = !pad.upright;
  try {
    localStorage.setItem(GRIPS, JSON.stringify({ ...grips(), [pad.id]: pad.upright }));
  } catch {
    /* storage unavailable: lasts until reload */
  }
  padSignal.emit();
}

export const supported = () => 'hid' in navigator;
const VENDOR = 0x057e;
const SIDES: Record<number, Side> = { 0x2006: 'left', 0x2007: 'right' };

let counter = 0;
const NEUTRAL = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Strength 0 … 1 on the logarithmic scale of the Joy-Con; 100 is the most that is safe for the motor. */
function amplitude(v: number) {
  if (v < 0.12) return 0;
  return Math.round(v > 0.23 ? Math.log2(v * 8.7) * 32 : Math.log2(v * 17) * 16);
}

/** Vibration data for one pitch. The motor plays two notes at once: the pitch itself in the low band (41 to 626 Hz)
    and, more softly, the octave above it in the high band (82 to 1253 Hz).
    https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering/blob/master/rumble_data_table.md */
export function rumbleData(hz: number, strength: number) {
  const note = clamp(Math.round(Math.log2(hz / 10) * 32), 0x41, 0xbf);
  const low = note - 0x40;
  const high = (note + 32 - 0x60) * 4;
  const loud = clamp(strength, 0, 1);
  const [a, b] = [amplitude(loud), amplitude(loud / 2)];
  const one = [high & 0xff, b * 2 + (high >> 8), low | (a % 2 ? 0x80 : 0), 0x40 + (a >> 1)];
  return [...one, ...one];
}

const send = (device: any, subcommand: number, args: number[]) =>
  device.sendReport(0x01, new Uint8Array([counter++ & 0x0f, ...NEUTRAL, subcommand, ...args])).catch(() => {});

/** One pulse at a time. A Joy-Con fades out by itself, so the data is sent again and again, which also makes glides. */
function motor(device: any) {
  const set = (data: number[]) => device.sendReport(0x10, new Uint8Array([counter++ & 0x0f, ...data])).catch(() => {});
  let again: ReturnType<typeof setInterval> | undefined;
  let stop: ReturnType<typeof setTimeout> | undefined;
  return ({ ms, strength, hz }: Pulse) => {
    clearInterval(again);
    clearTimeout(stop);
    const [from, to] = typeof hz === 'number' ? [hz, hz] : hz;
    const start = Date.now();
    const update = () => void set(rumbleData(from * (to / from) ** Math.min(1, (Date.now() - start) / ms), strength));
    update();
    again = setInterval(update, from === to ? 60 : 30);
    stop = setTimeout(() => {
      clearInterval(again);
      void set(NEUTRAL);
    }, ms);
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Asks for the Bluetooth address (subcommand 0x02), which identifies this very controller; again if the request gets lost. */
function readId(device: any) {
  return new Promise<string | null>((resolve) => {
    const done = (id: string | null) => {
      clearTimeout(timer);
      clearInterval(again);
      device.removeEventListener('inputreport', onReply);
      resolve(id);
    };
    const onReply = (e: any) => {
      if (e.reportId !== 0x21 || e.data.byteLength < 24 || e.data.getUint8(13) !== 0x02) return;
      done(Array.from({ length: 6 }, (_, i) => e.data.getUint8(18 + i).toString(16).padStart(2, '0')).join(':'));
    };
    const timer = setTimeout(() => done(null), 1500);
    const again = setInterval(() => void send(device, 0x02, []), 250);
    device.addEventListener('inputreport', onReply);
    void send(device, 0x02, []);
  });
}

const adding = keep('joycons-adding', () => new Set<any>());
const joined = keep('joycons', () => new Map<any, { pad: Pad; onReport: (e: any) => void }>());
/** Joy-Cons that send full reports, the only ones with usable buttons and sticks. */
const full = keep('joycons-full', () => new Set<any>());
const waking = keep('joycons-waking', () => new Set<any>());

/** Switches to full reports. Just after connecting the command is often lost, so it repeats until they arrive. */
async function wake(device: any, pad: Pad) {
  if (waking.has(device)) return;
  waking.add(device);
  full.delete(device);
  for (let i = 0; i < 20 && !full.has(device) && joined.has(device); i++) {
    await send(device, 0x03, [0x30]);
    await wait(250);
  }
  waking.delete(device);
  if (!full.has(device) || !joined.has(device)) return;
  await send(device, 0x48, [0x01]); /* vibration on */
  pad.driver.light?.(pad.seat);
  vibrate(pad, 'here');
  await readColor(device, pad);
}

/** Asks for the shell colour; replies get lost over Bluetooth now and then, so it asks again. */
async function readColor(device: any, pad: Pad) {
  for (let i = 0; i < 5 && !pad.color && joined.has(device); i++) {
    await send(device, 0x10, [COLOR_ADDRESS & 0xff, COLOR_ADDRESS >> 8, 0, 0, 3]);
    await wait(300);
  }
}

/** Takes the reports of a Joy-Con, also from the version that did so before an update. */
function listen(device: any, pad: Pad) {
  const before = joined.get(device);
  if (before) device.removeEventListener('inputreport', before.onReport);
  const onReport = (e: any) => {
    /* a simple report means it is not, or no longer, in the full mode */
    if (e.reportId === 0x3f) return void wake(device, pad);
    if (e.reportId === 0x30) {
      full.add(device);
      return feed(pad, parseReport(e.data, pad.driver.side!, !!pad.upright));
    }
    const color = e.reportId === 0x21 && parseColor(e.data);
    if (!color || color === pad.color) return;
    pad.color = color;
    padSignal.emit();
  };
  joined.set(device, { pad, onReport });
  device.addEventListener('inputreport', onReport);
}

async function add(device: any) {
  const side = SIDES[device.productId];
  if (device.vendorId !== VENDOR || !side || adding.has(device) || joined.has(device)) return;
  adding.add(device);
  try {
    if (!device.opened) await device.open();
    const pad = addPad({
      id: (await readId(device)) ?? side,
      name: side === 'left' ? 'Joy-Con links' : 'Joy-Con rechts',
      kind: 'joycon',
      side,
      pulse: motor(device),
      light: (seat) => void send(device, 0x30, [1 << (seat % 4)]),
    });
    pad.upright = grips()[pad.id] ?? true;
    listen(device, pad);
    void wake(device, pad);
  } finally {
    adding.delete(device);
  }
}

function remove(device: any) {
  const entry = joined.get(device);
  if (!entry) return;
  joined.delete(device);
  full.delete(device);
  device.removeEventListener('inputreport', entry.onReport);
  removePad(entry.pad);
}

/** Opens the browser's device chooser; must be called from a click. */
export async function connect() {
  const devices = await (navigator as any).hid.requestDevice({ filters: Object.keys(SIDES).map((p) => ({ vendorId: VENDOR, productId: Number(p) })) });
  for (const d of devices) await add(d);
}

/** Reattaches controllers this site was allowed to use before. */
export async function initJoycons(signal: AbortSignal) {
  if (!supported()) return;
  const hid = (navigator as any).hid;
  hid.addEventListener('connect', (e: any) => add(e.device).catch(() => {}), { signal });
  hid.addEventListener('disconnect', (e: any) => remove(e.device), { signal });
  joined.forEach(({ pad }, device) => listen(device, pad));
  for (const d of await hid.getDevices()) await add(d).catch(() => {});
}
