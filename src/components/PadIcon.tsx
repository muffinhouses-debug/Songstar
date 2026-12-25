/* A small picture of a player's controller: its kind, and for a Joy-Con its shell colour and how it is held. */
import type { ComponentChildren } from 'preact';
import { masterSeat, padSignal, pads, type Pad, type PadKind, type Side } from '../input/pads';
import { S } from '../store';

const INK = '#10121a';
const Dots = ({ x, y, r = 2, gap = 4.5, fills }: { x: number; y: number; r?: number; gap?: number; fills: string[] }) => (
  <>{[[0, -gap], [gap, 0], [0, gap], [-gap, 0]].map(([dx, dy], i) => <circle key={i} cx={x + dx} cy={y + dy} r={r} fill={fills[i % fills.length]} />)}</>
);
/* where accept (right) and decline (bottom) end up on the shell for each grip: 0 top, 1 right, 2 bottom, 3 left */
const ACCEPT = '#d7ff3c';
const DECLINE = '#ff9a3d';
function JoyConButtons({ side, upright, y }: { side: Side; upright: boolean; y: number }) {
  const [yes, no] = upright ? [1, 2] : side === 'left' ? [2, 3] : [0, 1];
  const at = [[0, -5.5], [5.5, 0], [0, 5.5], [-5.5, 0]];
  return <>{at.map(([dx, dy], i) => <circle key={i} cx={30 + dx} cy={y + dy} r={i === yes || i === no ? 3.4 : 2} fill={i === yes ? ACCEPT : i === no ? DECLINE : INK} stroke={INK} stroke-width="1.4" />)}</>;
}
const Stick = ({ x, y, r = 4.6 }: { x: number; y: number; r?: number }) => <><circle cx={x} cy={y} r={r} fill={INK} /><circle cx={x} cy={y} r={r * 0.55} fill="#59606e" /></>;
const Dpad = ({ x, y, fill = INK }: { x: number; y: number; fill?: string }) => <path d={`M${x - 1.6} ${y - 5}h3.2v3.4h3.4v3.2h-3.4v3.4h-3.2v-3.4h-3.4v-3.2h3.4z`} fill={fill} />;

/** Upright, the rail on the inner side. */
function JoyCon({ side, color, upright }: { side: Side; color: string; upright: boolean }) {
  const left = side === 'left';
  const [stick, dots] = left ? [21, 36] : [38, 23];
  return (
    <>
      <rect x={left ? 38 : 18} y="7" width="4" height="46" rx="1" fill="#59606e" stroke="#fff" stroke-width="1.5" />
      <path d={left ? 'M39 4H32A13 13 0 0 0 19 17V43A13 13 0 0 0 32 56H39Z' : 'M21 4H28A13 13 0 0 1 41 17V43A13 13 0 0 1 28 56H21Z'} fill={color} stroke="#fff" stroke-width="2" stroke-linejoin="round" />
      <Stick x={30} y={stick} r={5} />
      <JoyConButtons side={side} upright={upright} y={dots} />
      {left ? <path d="M32 10h5" stroke={INK} stroke-width="2" /> : <path d="M23 10h5M25.5 7.5v5" stroke={INK} stroke-width="2" />}
    </>
  );
}

const SHELL = 'M17 14H43C50 14 53 19 55 28L58 42C59 49 51 51 48 45L43 38H17L12 45C9 51 1 49 2 42L5 28C7 19 10 14 17 14Z';
const Shell = ({ fill, children }: { fill: string; children: ComponentChildren }) => <><path d={SHELL} fill={fill} stroke="#fff" stroke-width="2" stroke-linejoin="round" />{children}</>;

const GAMEPADS: Record<Exclude<PadKind, 'joycon'>, ComponentChildren> = {
  xbox: <Shell fill="#2f3542"><circle cx="30" cy="18.5" r="2.6" fill="#fff" /><Stick x={15} y={23} /><Dpad x={23} y={32} fill="#aab1bf" /><Stick x={37} y={32} /><Dots x={45} y={23} fills={['#ffd23f', '#ff5a4e', '#5fdc6b', '#4aa8ff']} /></Shell>,
  playstation: <Shell fill="#e9edf5"><rect x="23" y="16" width="14" height="9" rx="2" fill="#aab1bf" /><Dpad x={14} y={23} /><Stick x={23} y={32} /><Stick x={37} y={32} /><Dots x={46} y={23} fills={['#25b99a', '#e8475c', '#4a7bea', '#d868b4']} /></Shell>,
  switchpro: <Shell fill="#4a4f5a"><Stick x={15} y={23} /><Dpad x={23} y={32} /><Stick x={37} y={32} /><Dots x={45} y={23} fills={['#e9edf5']} /><path d="M24 18h4M32 18h4M34 16v4" stroke="#e9edf5" stroke-width="1.5" /></Shell>,
  other: <Shell fill="#8a92a3"><Dpad x={15} y={24} /><Stick x={23} y={32} /><Stick x={37} y={32} /><Dots x={45} y={24} fills={[INK]} /></Shell>,
};

/** Sideways the rail points up, so the left one is turned to the left and the right one to the right. */
const turn = (pad: Pad) => (pad.upright ? 0 : pad.driver.side === 'left' ? -90 : 90);

export const gripName = (pad: Pad) => (pad.upright ? 'hochkant' : 'quer');

export function PadIcon({ pad, cls = '' }: { pad: Pad; cls?: string }) {
  const { side, kind } = pad.driver;
  return (
    <svg class={cls} viewBox="0 0 60 60" aria-hidden="true">
      {kind === 'joycon' && side
        ? <g style={{ transform: `rotate(${turn(pad)}deg)`, transformOrigin: '30px 30px', transition: 'transform .25s' }}><JoyCon side={side} upright={!!pad.upright} color={pad.color ?? '#8a92a3'} /></g>
        : GAMEPADS[kind === 'joycon' ? 'other' : kind]}
    </svg>
  );
}

const PLACES = { up: 0, accept: 1, decline: 2, left: 3 };
const PLACE_NAMES = ['Obere', 'Rechte', 'Untere', 'Linke'];

/** The four face buttons with the one to press filled in: right accepts, bottom declines, however the controller is held. */
export const FaceButton = ({ press, label, mono, cls = '' }: { press: keyof typeof PLACES; label: string; mono?: boolean; cls?: string }) => (
  <svg class={cls} viewBox="0 0 32 32" role="img" aria-label={`${PLACE_NAMES[PLACES[press]]} Taste: ${label}`}>
    {[[16, 6], [26, 16], [16, 26], [6, 16]].map(([x, y], i) => {
      const on = i === PLACES[press];
      return <circle key={i} cx={x} cy={y} r={on ? 5.8 : 4} fill={on ? mono ? 'currentColor' : (press === 'decline' ? DECLINE : ACCEPT) : 'none'} stroke={on ? 'none' : mono ? 'currentColor' : '#fff'} stroke-width="1.8" />;
    })}
  </svg>
);

/** The button that turns a Joy-Con, minus on the left one and plus on the right one, and an arrow for what it does. */
export const TurnHint = ({ side, cls = '' }: { side: Side; cls?: string }) => (
  <svg class={cls} viewBox="0 0 46 22" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect width="46" height="22" rx="11" fill={INK} fill-opacity=".85" />
    <circle cx="11" cy="11" r="8.5" fill="#fff" />
    <path d={side === 'left' ? 'M6.5 11h9' : 'M6.5 11h9M11 6.5v9'} stroke={INK} stroke-width="2.8" />
    <path d="M38 12A6 6 0 1 1 36 6.6M36.6 3V7.2H32.4" stroke="#fff" stroke-width="2.4" />
  </svg>
);

/** For someone without a controller. */
export const MouseIcon = ({ cls = '' }: { cls?: string }) => (
  <svg class={cls} viewBox="0 0 60 60" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true">
    <rect x="18" y="9" width="24" height="42" rx="12" fill="rgba(16,18,26,.55)" /><path d="M30 17v8" />
  </svg>
);

/** On a button: which controller button does the same. Only shown if the controller of whoever may press it is connected.
    Small screens have no room for it, except where it is `big`; `colored` is for dark buttons. */
export function PadHint({ press, label, hold, by, big, colored, class: cls = '' }: { press: keyof typeof PLACES; label: string; hold?: boolean; by: 'active' | 'master' | 'next'; big?: boolean; colored?: boolean; class?: string }) {
  padSignal.useSubscribe();
  if (!pads.length) return null;
  const own = pads.some((p) => p.seat === S.cur);
  if (by === 'active' && !own) return null;
  const master = by === 'master' || !own;
  return (
    <span class={`ml-1 flex flex-none items-center gap-1.5 text-sm ${big ? '' : 'not-wide:hidden'} ${cls}`}>
      {master && `P${masterSeat() + 1}`}<FaceButton press={press} label={label} mono={!colored} cls={`flex-none ${big ? 'size-8! not-wide:size-6!' : 'size-6!'}`} />{hold && 'halten'}
    </span>
  );
}
