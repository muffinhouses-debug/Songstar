/* What the big screen tells the phones, and what a phone may ask for. The big screen runs the game; a phone's tap
   becomes a command only if the rules allow it for that player right now, like a controller button. */
import { openGaps, type Command } from '../input/commands';
import { canCall } from '../game/rules';
import { PLAYER_COLORS } from '../lib/util';
import type { Phase, State } from '../types';

export interface PhoneCard { y: number; t: string; a: string }

export interface PhoneView {
  phase: Phase;
  mode: State['mode'];
  target: number;
  players: { name: string; char: string; color: string; chips: number; cards: PhoneCard[] }[];
  /** Whose turn it is; -1 outside a game. */
  cur: number;
  /** The gap the active player chose, and whether it is logged in. */
  slot: number | null;
  locked: boolean;
  /** The player placing a HITSTER! card now. */
  placing: number | null;
  chal: { pi: number; slot: number | null }[];
  /** Players who may call HITSTER! right now. */
  can: number[];
  /** Milliseconds left to call HITSTER!, measured when the view was sent. */
  callLeft: number;
  /** The song just revealed; never the one still playing. */
  last: (PhoneCard & { ok: boolean; thief: number | null; earned: boolean }) | null;
  /** The song cannot be played; the big screen skips it. */
  stuck: boolean;
}

export type Intent = { t: 'hitster' | 'lock' | 'skip' | 'next' | 'earn' } | { t: 'gap'; i: number };

const inGame = (S: State) => S.phase === 'order' || S.phase === 'play' || S.phase === 'reveal' || S.phase === 'end';

/** The view without the time left, to tell whether anything changed. */
export function viewOf(S: State): Omit<PhoneView, 'callLeft'> & { callUntil: number } {
  const game = inGame(S) && S.players.length > 0;
  const card = (id: number): PhoneCard => ({ y: S.pool[id].y, t: S.pool[id].t, a: S.pool[id].a });
  const last = S.phase === 'reveal' && S.last ? S.last : null;
  return {
    phase: S.phase,
    mode: S.mode,
    target: S.target,
    players: game
      ? S.players.map((p, i) => ({ name: p.name.trim() || 'P' + (i + 1), char: p.char, color: PLAYER_COLORS[i % PLAYER_COLORS.length], chips: p.chips, cards: p.cards.map(card) }))
      : S.roster.map((r, i) => ({ name: r.name.trim() || 'P' + (i + 1), char: r.char, color: PLAYER_COLORS[i % PLAYER_COLORS.length], chips: S.chips0, cards: [] })),
    cur: game ? S.cur : -1,
    slot: S.phase === 'play' ? S.slot : null,
    locked: S.phase === 'play' && S.locked,
    placing: S.phase === 'play' && S.placing !== null ? S.chal[S.placing]?.pi ?? null : null,
    chal: S.phase === 'play' ? S.chal.map((c) => ({ pi: c.pi, slot: c.slot })) : [],
    can: S.phase === 'play' ? S.players.map((_, i) => i).filter((i) => canCall(S, i)) : [],
    callUntil: S.phase === 'play' ? S.callUntil : 0,
    last: last ? { ...card(last.id), ok: last.ok, thief: last.thief ?? null, earned: !!S.earned } : null,
    stuck: S.phase === 'play' && !!S.aerr,
  };
}

/** The view as sent: the deadline becomes the time left, since the phone's clock may differ. */
export function sendable(S: State, now = Date.now()): PhoneView {
  const { callUntil, ...v } = viewOf(S);
  return { ...v, callLeft: callUntil ? Math.max(0, callUntil - now) : 0 };
}

/** What a phone's tap does for player `me`, or null if it is not theirs to do now. */
export function phoneCommand(S: State, me: number, it: Intent): Command | null {
  /* moving on would drop a year that is being corrected on the big screen */
  if (!S.players[me] || S.yearEdit) return null;
  const active = me === S.cur;
  if (S.phase === 'reveal') {
    if (!active) return null;
    if (it.t === 'next') return { kind: 'play', act: 'next' };
    return it.t === 'earn' && !S.earned ? { kind: 'play', act: 'earn' } : null;
  }
  if (S.phase !== 'play' || S.aerr) return null;
  switch (it.t) {
    case 'hitster':
      return canCall(S, me) ? { kind: 'play', act: 'hitster', i: me } : null;
    case 'gap':
      if (S.placing !== null) return S.chal[S.placing].pi === me && openGaps(S).includes(it.i) ? { kind: 'play', act: 'slot', i: it.i } : null;
      return active && !S.locked && it.i <= S.players[S.cur].cards.length ? { kind: 'play', act: 'slot', i: it.i } : null;
    case 'lock':
      return active && S.placing === null && S.slot !== null && !S.locked ? { kind: 'play', act: 'lock' } : null;
    case 'skip':
      return active && !S.locked && S.players[me].chips > 0 && S.deck.length > 0 ? { kind: 'play', act: 'skip' } : null;
    default:
      return null;
  }
}
