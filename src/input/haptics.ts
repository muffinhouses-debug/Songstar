/* What the controllers let their players feel. Only events that concern a player reach their controller:
   something to do, an answer to their own press, or their own result. Browsing stays silent. */
import { CALL_MS, canCall, ranking, type GameAction, type Result } from '../game/rules';
import type { State } from '../types';

export interface Pulse {
  ms: number;
  /** 0 … 1 */
  strength: number;
  /** Pitch for the Joy-Cons, which feel strongest at about 160 to 320 Hz; two values glide from one to the other.
      Controllers with plain motors only tell low from high, so the rhythm has to be enough to recognise a pattern. */
  hz: number | [from: number, to: number];
  /** Milliseconds of silence afterwards. */
  pause?: number;
}

const p = (ms: number, strength: number, hz: Pulse['hz'], pause = 0): Pulse => ({ ms, strength, hz, pause });

/* where a sound plays at the same time (audio/sfx.ts), the pitches follow it */
export const PATTERNS = {
  /* answers to a press */
  tick: [p(50, 0.45, 400)],
  nope: [p(55, 0.6, 110, 60), p(55, 0.6, 110)],
  coin: [p(50, 0.5, 320, 50), p(110, 0.75, 480)],
  slam: [p(260, 1, [200, 70])],
  /* something to do */
  here: [p(220, 0.8, 240)],
  turn: [p(130, 0.7, 210, 110), p(130, 0.7, 280)],
  invite: [p(200, 0.55, 300)],
  beat: [p(70, 0.45, 240)],
  /* something happened to you */
  alarm: [p(90, 1, 380, 60), p(90, 1, 190, 60), p(90, 1, 380)],
  win: [p(80, 0.6, 196, 60), p(80, 0.75, 262, 60), p(320, 1, 392)],
  lose: [p(500, 0.75, [170, 70])],
  victory: [p(130, 0.7, 196, 50), p(130, 0.75, 262, 50), p(130, 0.8, 330, 50), p(360, 1, 392, 50), p(120, 0.8, 330, 50), p(700, 1, 392)],
} satisfies Record<string, Pulse[]>;

export type Feel = keyof typeof PATTERNS;

/** For /controller, so everyone can learn them. */
export const FEEL_LABEL: Record<Feel, string> = {
  tick: 'Angenommen', nope: 'Geht gerade nicht', coin: 'Chip bekommen', slam: 'Hitster! gerufen',
  here: 'Das bist du', turn: 'Du bist dran', invite: 'Du kannst Hitster! rufen', beat: 'Zeit läuft ab',
  alarm: 'Hitster! gegen dich', win: 'Karte bekommen', lose: 'Leider falsch', victory: 'Gewonnen',
};

export interface Cue {
  player: number;
  feel: Feel;
  /** Milliseconds from now, to match the sounds in game/actions.ts. */
  at: number;
  /** Raises the whole pattern by this factor. */
  pitch: number;
}

const RESULT_AT = 800;
const THIEF_AT = 1500;
const FANFARE_AT = 150;

/** Who feels what after this action. */
export function cues(S: State, act: GameAction, r: Result): Cue[] {
  const list: Cue[] = [];
  const add = (player: number, feel: Feel, at = 0, pitch = 1) => list.push({ player, feel, at, pitch });

  /* whoever just logged in a gap: the player on the move, or the last one who called HITSTER! */
  const placed = act === 'lock' ? S.cur : act === 'slot' && S.locked ? S.chal[S.chal.length - 1].pi : null;
  if (placed !== null) add(placed, 'tick');

  if (act === 'hitster') {
    add(S.chal[S.placing!].pi, 'slam');
    add(S.cur, 'alarm');
  } else if (r.reveal && r.ok !== undefined) {
    const { chal = [], thief } = S.last!;
    add(S.cur, r.ok ? 'win' : 'lose', RESULT_AT);
    for (const c of chal) add(c.pi, c.pi === thief ? 'win' : 'lose', c.pi === thief ? THIEF_AT : RESULT_AT);
  } else if (placed !== null) {
    S.players.forEach((_, i) => {
      if (!canCall(S, i)) return;
      add(i, 'invite');
      /* higher every second */
      [3000, 2000, 1000].forEach((left, k) => add(i, 'beat', CALL_MS - left, 1 + k * 0.3));
    });
  } else if (r.end) {
    const best = ranking(S).filter((p) => p.rank === 1);
    S.players.forEach((p, i) => best.some((b) => b.cards === p.cards) && add(i, 'victory', FANFARE_AT));
  } else if (act === 'earn') add(S.cur, 'coin');
  else if (act === 'next' || act === 'begin') add(S.cur, 'turn');
  else if (act === 'skip') add(S.cur, 'tick');
  return list;
}
