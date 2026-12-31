/* What a controller button does, depending on the screen and whose controller it is. */
import { canCall, type GameAction } from '../game/rules';
import type { State } from '../types';
import type { Button } from './pads';

export type Command =
  | { kind: 'play'; act: GameAction; i?: number }
  | { kind: 'cursor'; i: number }
  | { kind: 'start' | 'again' | 'music' | 'original' | 'menu' | 'allready' }
  | { kind: 'cycle' | 'name'; player: number; dir: 1 | -1 }
  | { kind: 'ready' | 'unready' | 'join' | 'random'; player: number }
  | { kind: 'year'; player: number }
  | { kind: 'spotlight' | 'grip'; player: number };

/** Everyone choosing a character right now: the players with a connected controller, and the one the mouse chooses for.
    Controller n belongs to player n and to nobody else. */
export const choosers = (sel: { i: number; ready: boolean[] }, seats: number[]) =>
  sel.ready.map((_, p) => p).filter((p) => !sel.ready[p] && (p === sel.i || seats.includes(p)));

/** Gaps of the active timeline that can still be chosen. */
export function openGaps(S: State) {
  const n = S.players[S.cur].cards.length + 1;
  return Array.from({ length: n }, (_, i) => i).filter((i) => !S.chal.some((c) => c.slot === i) && (S.placing === null || i !== S.slot));
}

/** Moves from gap to gap of the active timeline, skipping the cards. From a card opened by click it goes to the gap beside it. */
export function browse(S: State, dir: 1 | -1): Command | null {
  if (S.locked) return null;
  const n = S.players[S.cur].cards.length;
  let i = dir > 0 ? 0 : n;
  if (S.slot != null) i = Math.max(0, Math.min(n, S.slot + dir));
  else if (S.peek != null) i = dir > 0 ? S.peek + 1 : S.peek;
  return { kind: 'play', act: 'slot', i };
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
/** Buttons that call HITSTER! during play. */
export const isCall = (b: Button) => b === 'north' || isShoulder(b);
export const isShoulder = (b: Button) => b === 'shoulder' || b === 'sl' || b === 'sr';

export type YearCommand = { kind: 'step'; by: number } | { kind: 'guess' | 'card' | 'apply' | 'close' };

/** While a year is being corrected. */
export function yearCommand(button: Button, held: boolean): YearCommand | null {
  if (held) return null;
  const by = { left: -1, right: 1, up: 10, down: -10 }[button as string];
  if (by) return { kind: 'step', by };
  if (isShoulder(button)) return { kind: 'card' };
  return button === ACCEPT ? { kind: 'apply' } : button === DECLINE ? { kind: 'close' } : button === 'west' ? { kind: 'guess' } : null;
}

/** `me` is the player the controller belongs to; with more controllers than players the last ones have nobody.
    What is nobody's turn (start, again, music, the menu, the shared cards of draw mode) is up to the `master`, player 1,
    and so is going on after the reveal when the active player has no controller (`alone`). */
export function command(S: State, me: number, button: Button, held: boolean, master = me === 0, alone = false): Command | null {
  const dir = button === 'left' ? -1 : button === 'right' ? 1 : null;
  if (S.phase === 'setup') return master && button === ACCEPT && !held ? { kind: 'start' } : null;

  if (button === 'start' && held) return master ? { kind: 'menu' } : null;
  /* the game settings are buttons: the master controller moves through them like a menu */
  if (S.phase === 'lobby') return null;

  if (S.phase === 'select') {
    const sel = S.sel!;
    const playing = me < S.roster.length;
    if (isShoulder(button)) return playing && !held ? { kind: 'spotlight', player: me } : null;
    if (button === 'start') return playing && !held ? { kind: 'grip', player: me } : null;
    if (button === DECLINE) return playing && sel.ready[me] && !held ? { kind: 'unready', player: me } : null;
    if (held) return null;
    if (master && button === ACCEPT && sel.ready.every(Boolean)) return { kind: 'start' };
    if (!playing) return button === ACCEPT ? { kind: 'join', player: me } : null;
    if (sel.ready[me]) return master && button === ACCEPT ? { kind: 'allready' } : null;
    if (button === 'west') return { kind: 'random', player: me };
    if (dir) return { kind: 'cycle', player: me, dir };
    if (button === 'up' || button === 'down') return { kind: 'name', player: me, dir: button === 'up' ? -1 : 1 };
    return button === ACCEPT ? { kind: 'ready', player: me } : null;
  }

  /* whoever notices a wrong year may correct it */
  if (button === DECLINE && !held && (S.phase === 'reveal' || (S.phase === 'draw' && S.flipped && S.mystery !== null))) return { kind: 'year', player: me };

  if (S.phase === 'order') return master && button === ACCEPT && !held ? { kind: 'play', act: 'begin' } : null;

  if (S.phase === 'end') return master && button === ACCEPT && held ? { kind: 'again' } : null;

  if (S.phase === 'draw') {
    if (held || !master) return null;
    if (S.flipped && button === 'north') return { kind: 'original' };
    if (S.aerr && !S.flipped && button === ACCEPT) return { kind: 'play', act: 'draw' };
    if (button === ACCEPT) return { kind: 'play', act: S.flipped ? 'draw' : 'flip' };
    return button === 'start' ? { kind: 'music' } : null;
  }

  if (button === 'start') return held || !master ? null : { kind: 'music' };
  const active = me === S.cur;

  if (S.phase === 'reveal') {
    if (held || !(active || (master && alone))) return null;
    if (button === 'north') return { kind: 'original' };
    return button === ACCEPT ? { kind: 'play', act: 'next' } : button === 'west' ? { kind: 'play', act: 'earn' } : null;
  }

  /* the song cannot be played: on to another one */
  if (S.aerr && master && button === ACCEPT && !held) return { kind: 'play', act: 'skipfree' };

  /* play: while someone places a HITSTER! card, only their controller counts */
  if (S.placing !== null) {
    if (held || S.chal[S.placing].pi !== me) return null;
    if (dir) return { kind: 'cursor', i: step(openGaps(S), S.cursor, dir) };
    return button === ACCEPT && S.cursor !== null ? { kind: 'play', act: 'slot', i: S.cursor } : null;
  }

  if (isCall(button) && !held) {
    return canCall(S, me) ? { kind: 'play', act: 'hitster', i: me } : null;
  }
  if (!active) return null;
  /* spending chips needs a long press, so nobody does it by accident */
  if (held) return button === DECLINE ? { kind: 'play', act: 'skip' } : null;
  if (dir) return browse(S, dir);
  return button === ACCEPT && S.slot !== null && !S.locked ? { kind: 'play', act: 'lock' } : null;
}
