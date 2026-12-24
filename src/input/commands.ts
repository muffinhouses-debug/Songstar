/* What a controller button does, depending on the screen and whose controller it is. */
import { freeSlots, type GameAction } from '../game/rules';
import type { State } from '../types';
import type { Button } from './pads';

export type Command =
  | { kind: 'play'; act: GameAction; i?: number }
  | { kind: 'cursor'; i: number }
  | { kind: 'start' | 'again' | 'music' }
  | { kind: 'cycle'; player: number; dir: 1 | -1 }
  | { kind: 'ready' | 'unready'; player: number }
  | { kind: 'spotlight' | 'grip'; player: number };

/** Everyone choosing a character right now: the players with a connected controller, and the one the mouse chooses for.
    Controller n belongs to player n and to nobody else. */
export const choosers = (sel: { i: number; ready: boolean[] }, seats: number[]) =>
  sel.ready.map((_, p) => p).filter((p) => !sel.ready[p] && (p === sel.i || seats.includes(p)));

/** Gaps of the active timeline that can still be chosen. */
function openGaps(S: State) {
  const n = S.players[S.cur].cards.length + 1;
  return Array.from({ length: n }, (_, i) => i).filter((i) => !S.chal.some((c) => c.slot === i) && (S.placing === null || i !== S.slot));
}

/** Moves along gap, card, gap, card … of the active timeline: on a gap that gap is chosen, on a card its song is shown. */
export function browse(S: State, dir: 1 | -1): Command | null {
  if (S.chal.length) return null;
  const n = S.players[S.cur].cards.length;
  const at = S.slot != null ? 2 * S.slot : S.peek != null ? 2 * S.peek + 1 : null;
  const p = at === null ? (dir > 0 ? 0 : 2 * n) : Math.max(0, Math.min(2 * n, at + dir));
  return p % 2 ? { kind: 'play', act: 'peek', i: (p - 1) / 2 } : { kind: 'play', act: 'slot', i: p / 2 };
}

/** The next free gap for someone placing a HITSTER! card. */
export const placeStep = (S: State, dir: 1 | -1): Command => ({ kind: 'cursor', i: step(openGaps(S), S.cursor, dir) });

function step(gaps: number[], from: number | null, dir: 1 | -1) {
  if (from === null || !gaps.includes(from)) return dir > 0 ? gaps[0] : gaps[gaps.length - 1];
  return gaps[Math.max(0, Math.min(gaps.length - 1, gaps.indexOf(from) + dir))];
}

/* as on Nintendo controllers: the right button accepts, the bottom one declines */
const ACCEPT: Button = 'east';
const DECLINE: Button = 'south';
const isShoulder = (b: Button) => b === 'shoulder' || b === 'sl' || b === 'sr';

/** `me` is the player the controller belongs to; with more controllers than players the last ones have nobody.
    What is nobody's turn (start, again, music, the shared cards of draw mode) is up to the `master`, player 1. */
export function command(S: State, me: number, button: Button, held: boolean, master = me === 0): Command | null {
  const dir = button === 'left' ? -1 : button === 'right' ? 1 : null;
  if (S.phase === 'setup') return master && button === ACCEPT && !held ? { kind: 'start' } : null;

  if (S.phase === 'select') {
    const sel = S.sel!;
    const playing = me < S.roster.length;
    if (isShoulder(button)) return playing && !held ? { kind: 'spotlight', player: me } : null;
    if (button === 'start') return playing && !held ? { kind: 'grip', player: me } : null;
    if (button === DECLINE) return playing && sel.ready[me] && !held ? { kind: 'unready', player: me } : null;
    if (sel.ready.every(Boolean)) return master && button === ACCEPT && !held ? { kind: 'start' } : null;
    if (!playing || sel.ready[me] || held) return null;
    if (dir) return { kind: 'cycle', player: me, dir };
    return button === ACCEPT ? { kind: 'ready', player: me } : null;
  }

  if (S.phase === 'end') return master && button === ACCEPT && held ? { kind: 'again' } : null;

  if (S.phase === 'draw') {
    if (held || !master) return null;
    if (button === ACCEPT) return { kind: 'play', act: S.flipped ? 'draw' : 'flip' };
    return button === 'start' ? { kind: 'music' } : null;
  }

  if (button === 'start') return held || !master ? null : { kind: 'music' };
  const active = me === S.cur;

  if (S.phase === 'reveal') {
    if (held || !active) return null;
    return button === ACCEPT ? { kind: 'play', act: 'next' } : button === 'west' ? { kind: 'play', act: 'earn' } : null;
  }

  /* play: while someone places a HITSTER! card, only their controller counts */
  if (S.placing !== null) {
    if (held || S.chal[S.placing].pi !== me) return null;
    if (dir) return { kind: 'cursor', i: step(openGaps(S), S.cursor, dir) };
    return button === ACCEPT && S.cursor !== null ? { kind: 'play', act: 'slot', i: S.cursor } : null;
  }

  if ((button === 'north' || isShoulder(button)) && !held) {
    const canCall = !active && S.players[me]?.chips > 0 && !S.chal.some((c) => c.pi === me);
    return canCall && S.slot !== null && freeSlots(S) > 0 ? { kind: 'play', act: 'hitster', i: me } : null;
  }
  if (!active) return null;
  /* spending chips needs a long press, so nobody does it by accident */
  if (held) return button === 'west' ? { kind: 'play', act: 'buy' } : button === DECLINE ? { kind: 'play', act: 'skip' } : null;
  if (dir) return browse(S, dir);
  return button === ACCEPT && S.slot !== null ? { kind: 'play', act: 'lock' } : null;
}
