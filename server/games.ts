import type { GameRecord } from '../src/types.ts';

const isInt = (x: unknown): x is number => Number.isInteger(x);
const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;

const isTallies = (x: unknown) => !!x && typeof x === 'object' && Object.values(x).every((t) => isInt(t?.right) && isInt(t.total));
const isStats = (x: GameRecord['stats'][number]) =>
  [x?.turns, x?.right, x?.bought, x?.skipped, x?.named, x?.calls, x?.steals].every(isInt) && isTallies(x.decades) && isTallies(x.genres);

/** The game if it is complete enough to be listed again later, otherwise null. */
export function parseGame(x: unknown): GameRecord | null {
  const g = x as GameRecord | null;
  if (!g || typeof g !== 'object') return null;
  if (!isText(g.id, 64) || !g.id || !isInt(g.start) || !isInt(g.saved) || !(g.end === null || isInt(g.end))) return null;
  if (!['timeline', 'draw'].includes(g.mode) || !isInt(g.target) || !isInt(g.count)) return null;
  if (![g.songs, g.log, g.players, g.stats].every(Array.isArray) || g.stats.length !== g.players.length) return null;
  const isSong = (i: unknown) => isInt(i) && i >= 0 && i < g.songs.length;
  const ok =
    g.songs.every((s) => isText(s?.t, 1000) && isText(s.a, 1000) && isInt(s.y)) &&
    g.log.every((e) => isSong(e?.song)) &&
    g.stats.every(isStats) &&
    g.players.every((p) => isText(p?.name, 100) && isText(p.char, 100) && isInt(p.chips) && Array.isArray(p.cards) && p.cards.every(isSong));
  return ok ? g : null;
}
