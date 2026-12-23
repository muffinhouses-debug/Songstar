/* What a controller button does, depending on the screen and whose controller it is. */
import { freeSlots, type GameAction } from '../game/rules';
import type { State } from '../types';
import type { Button } from './pads';

export type Command =
  | { kind: 'play'; act: GameAction; i?: number }
  | { kind: 'cursor'; i: number }
  | { kind: 'start' | 'again' | 'music' }
  | { kind: 'cycle'; player: number; dir: 1 | -1 }
  | { kind: 'ready'; player: number };

/** Controller p % count steers player p, so two controllers are enough for any number of players. */
export const playersOf = (pad: number, padCount: number, players: number) =>
  Array.from({ length: players }, (_, p) => p).filter((p) => p % padCount === pad);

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

export function command(S: State, pad: number, padCount: number, button: Button, held: boolean): Command | null {
  const dir = button === 'left' ? -1 : button === 'right' ? 1 : null;
  if (S.phase === 'setup') return button === 'south' && !held ? { kind: 'start' } : null;

  if (S.phase === 'select') {
    const sel = S.sel!;
    const own = playersOf(pad, padCount, S.roster.length);
    const player = own.find((p) => !sel.ready[p]);
    if (sel.ready.every(Boolean)) return button === 'south' && !held ? { kind: 'start' } : null;
    if (player === undefined || held) return null;
    if (dir) return { kind: 'cycle', player, dir };
    return button === 'south' ? { kind: 'ready', player } : null;
  }

  if (S.phase === 'end') return button === 'south' && held ? { kind: 'again' } : null;

  if (S.phase === 'draw') {
    if (held) return null;
    if (button === 'south') return { kind: 'play', act: S.flipped ? 'draw' : 'flip' };
    return button === 'start' ? { kind: 'music' } : null;
  }

  if (button === 'start') return held ? null : { kind: 'music' };
  const own = playersOf(pad, padCount, S.players.length);
  const active = own.includes(S.cur);

  if (S.phase === 'reveal') {
    if (held || !active) return null;
    return button === 'south' ? { kind: 'play', act: 'next' } : button === 'west' ? { kind: 'play', act: 'earn' } : null;
  }

  /* play: while someone places a HITSTER! card, only their controller counts */
  if (S.placing !== null) {
    if (held || !own.includes(S.chal[S.placing].pi)) return null;
    if (dir) return { kind: 'cursor', i: step(openGaps(S), S.cursor, dir) };
    return button === 'south' && S.cursor !== null ? { kind: 'play', act: 'slot', i: S.cursor } : null;
  }

  if ((button === 'north' || button === 'sl' || button === 'sr') && !held) {
    const caller = own.find((p) => p !== S.cur && S.players[p].chips > 0 && !S.chal.some((c) => c.pi === p));
    return caller !== undefined && S.slot !== null && freeSlots(S) > 0 ? { kind: 'play', act: 'hitster', i: caller } : null;
  }
  if (!active) return null;
  /* spending chips needs a long press, so nobody does it by accident */
  if (held) return button === 'west' ? { kind: 'play', act: 'buy' } : button === 'east' ? { kind: 'play', act: 'skip' } : null;
  if (dir) return browse(S, dir);
  return button === 'south' && S.slot !== null ? { kind: 'play', act: 'lock' } : null;
}
