/* Game rules as plain actions on the state, without any UI or audio.
   Joy-Cons (and anything else that controls the game) send the same actions. */
import { songKey } from '../lib/songKey';
import { shuffle } from '../lib/util';
import type { Deck, PoolSong, State } from '../types';

export function buildPool(decks: Deck[]): PoolSong[] {
  const seen = new Set<string>();
  const pool: PoolSong[] = [];
  for (const d of decks.filter((d) => d.on))
    for (const s of d.songs) {
      if (!s.y) continue;
      const k = (s.f || s.u || s.sp || s.am || s.t + '|' + s.a).toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      pool.push({ ...s, y: s.y, pl: d.name });
    }
  return pool;
}

/** The songs of the chosen decks that the next game would use. */
export function songPool(S: State, pick = S.songPick) {
  const pool = buildPool(S.decks);
  return pick === 'new' ? pool.filter((s) => !S.played.has(songKey(s))) : pool;
}

/** How many songs a game needs at least. */
export const songsNeeded = (S: State, keepPlayers = false) =>
  S.mode === 'draw' ? 1 : (keepPlayers && S.players.length ? S.players : S.roster).length + 3;

/** How long the others can call HITSTER! after somebody logged in a gap. */
export const CALL_MS = 10_000;

/** Indices of the players in the order they take turns. */
export const turnOrder = (S: Pick<State, 'players' | 'order'>) =>
  S.order?.length === S.players.length ? S.order : S.players.map((_, i) => i);

/** Who is on the move after the current player. */
export function nextPlayer(S: Pick<State, 'players' | 'order' | 'cur'>) {
  const order = turnOrder(S);
  return order[(order.indexOf(S.cur) + 1) % order.length];
}

function clearTurn(S: State) {
  S.slot = null;
  S.locked = false;
  S.callUntil = 0;
  S.chal = [];
  S.placing = null;
  S.hsAt = 0;
  S.cursor = null;
  S.peek = null;
}

export function start(S: State, keepPlayers: boolean) {
  S.prep = false;
  S.cardFxFor = null;
  S.pool = songPool(S);
  S.deck = shuffle(S.pool.map((_, i) => i));
  clearTurn(S);
  S.last = null;
  S.earned = false;
  S.flipped = false;
  S.msg = '';
  S.sel = null;
  S.log = [];
  S.endTab = 'podium';
  S.statFor = null;
  if (S.mode === 'draw') {
    S.drawn = 1;
    S.mystery = S.deck.pop()!;
    S.phase = 'draw';
    return;
  }
  const who =
    keepPlayers && S.players.length
      ? S.players.map((p) => ({ name: p.name, char: p.char }))
      : S.roster.map((r, i) => ({ name: r.name.trim() || 'Person ' + (i + 1), char: r.char }));
  S.players = who.map((w) => ({ ...w, cards: [S.deck.pop()!], chips: S.chips0 }));
  /* only the turns are drawn: everyone keeps their number, colour and controller */
  const order = S.players.map((_, i) => i);
  S.order = S.drawOrder ? shuffle(order) : order;
  S.cur = S.order[0];
  S.mystery = S.deck.pop()!;
  S.phase = S.drawOrder && order.length > 1 ? 'order' : 'play';
  S.hsNew = null;
}

/** Free gaps left on the current player's timeline for another HITSTER! call. */
export const freeSlots = (S: State) =>
  S.players[S.cur].cards.length + 1 - (S.slot !== null ? 1 : 0) - S.chal.filter((c) => c.slot !== null).length;

/** Whether this player may call HITSTER! right now. */
export const canCall = (S: State, i: number) =>
  S.locked && S.placing === null && i !== S.cur && S.players[i]?.chips > 0 && !S.chal.some((c) => c.pi === i) && freeSlots(S) > 0;

/** Gives the others time to call HITSTER!, or reveals at once if nobody is left who could. */
function waitForCalls(S: State): Result | null {
  if (!S.players.some((_, i) => canCall(S, i))) return GAME.reveal(S);
  S.callUntil = Date.now() + CALL_MS;
  return {};
}

export const isOver = (S: State) => S.players.some((x) => x.cards.length >= S.target) || !S.deck.length;

/** Where a song of this year belongs on a sorted timeline. */
function insertAt(S: State, cards: number[], year: number) {
  const i = cards.findIndex((id) => S.pool[id].y > year);
  return i < 0 ? cards.length : i;
}

export interface Result {
  reveal?: boolean;
  ok?: boolean;
  thief?: boolean;
  card?: boolean;
  end?: boolean;
  hs?: boolean;
}

/** Every action returns null when it is not allowed right now. */
export const GAME = {
  /* the turn order has been shown, the first song starts */
  begin(S: State): Result | null {
    if (S.phase !== 'order') return null;
    S.phase = 'play';
    return { card: true };
  },

  slot(S: State, i: number): Result | null {
    if (S.placing !== null) {
      const c = S.chal[S.placing];
      if (i === S.slot || S.chal.some((x) => x.slot === i)) return null;
      c.slot = i;
      S.placing = null;
      S.cursor = null;
      return waitForCalls(S);
    }
    if (S.locked) return null;
    S.slot = i;
    S.peek = null;
    return {};
  },

  /* look at a card of the timeline while browsing; no gap is chosen then */
  peek(S: State, i: number): Result | null {
    if (S.locked || i < 0 || i >= S.players[S.cur].cards.length) return null;
    S.peek = i;
    S.slot = null;
    return {};
  },

  /* another player calls HITSTER!, which stops the timer until they have picked a gap */
  hitster(S: State, i: number): Result | null {
    if (!canCall(S, i)) return null;
    S.players[i].chips--;
    S.callUntil = 0;
    S.chal.push({ pi: i, slot: null });
    S.placing = S.chal.length - 1;
    S.hsNew = i;
    S.hsAt = Date.now();
    return { hs: true };
  },

  /* the active player logs in their gap; from here on the others can call HITSTER! */
  lock(S: State): Result | null {
    if (S.slot === null || S.locked) return null;
    S.locked = true;
    return waitForCalls(S);
  },

  /* the timer ran out, or nobody is left who could call HITSTER! */
  reveal(S: State): Result | null {
    if (S.phase !== 'play' || S.slot === null || !S.locked || S.placing !== null) return null;
    S.callUntil = 0;
    const song = S.mystery!;
    const y = S.pool[song].y;
    const c = S.players[S.cur].cards;
    const valid = (i: number) => (i === 0 || S.pool[c[i - 1]].y <= y) && (i === c.length || y <= S.pool[c[i]].y);
    const ok = valid(S.slot);
    const chal = S.chal.map((x) => ({ pi: x.pi, slot: x.slot, ok: valid(x.slot!) }));
    const th = ok ? undefined : chal.find((x) => x.ok);
    if (ok) c.splice(S.slot, 0, song);
    else if (th) {
      const tc = S.players[th.pi].cards;
      tc.splice(insertAt(S, tc, y), 0, song);
    }
    S.last = { id: song, ok, chal, thief: th ? th.pi : null };
    S.log?.push({ p: S.cur, song, how: 'guess', ok, chal: chal.map((x) => ({ pi: x.pi, ok: !!x.ok })), thief: th ? th.pi : null });
    S.earned = false;
    S.phase = 'reveal';
    return { reveal: true, ok, thief: !!th };
  },

  skip(S: State): Result | null {
    const p = S.players[S.cur];
    if (p.chips < 1 || !S.deck.length || S.locked) return null;
    p.chips--;
    S.log?.push({ p: S.cur, song: S.mystery!, how: 'skip', ok: false });
    S.deck.unshift(S.mystery!);
    S.mystery = S.deck.pop()!;
    clearTurn(S);
    return { card: true };
  },

  /* skip an unplayable file without paying; HITSTER! calls on it get their chip back */
  skipfree(S: State): Result {
    S.chal.forEach((c) => S.players[c.pi].chips++);
    clearTurn(S);
    if (S.deck.length) {
      S.mystery = S.deck.pop()!;
      return { card: true };
    }
    S.phase = 'end';
    return { end: true };
  },

  earn(S: State): Result | null {
    if (S.earned) return null;
    S.players[S.cur].chips++;
    S.earned = true;
    const last = S.log?.[S.log.length - 1];
    if (last) last.earned = true;
    return {};
  },

  next(S: State): Result {
    clearTurn(S);
    if (isOver(S)) {
      S.phase = 'end';
      return { end: true };
    }
    S.cur = nextPlayer(S);
    S.mystery = S.deck.pop()!;
    S.phase = 'play';
    return { card: true };
  },

  flip(S: State): Result | null {
    if (S.flipped || S.mystery === null) return null;
    S.log?.push({ p: -1, song: S.mystery, how: 'draw', ok: true });
    S.flipped = true;
    return { reveal: true };
  },

  draw(S: State): Result {
    S.flipped = false;
    S.mystery = S.deck.length ? S.deck.pop()! : null;
    if (S.mystery !== null) S.drawn++;
    return { card: true };
  },
};

export type GameAction = keyof typeof GAME;

export function ranking(S: Pick<State, 'players'>) {
  const rk = S.players.slice().sort((a, b) => b.cards.length - a.cards.length || b.chips - a.chips);
  let r = 0;
  return rk.map((p, k) => {
    if (k === 0 || p.cards.length !== rk[k - 1].cards.length || p.chips !== rk[k - 1].chips) r = k + 1;
    return { ...p, rank: r };
  });
}
