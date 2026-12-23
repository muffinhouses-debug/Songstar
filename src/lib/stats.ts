/* Statistics for the end screen, computed from the game log. */
import type { State } from '../types';

export interface Tally {
  right: number;
  total: number;
}

export interface PlayerStats {
  turns: number;
  right: number;
  bought: number;
  skipped: number;
  named: number;
  calls: number;
  steals: number;
  decades: Record<string, Tally>;
  genres: Record<string, Tally>;
  /** Best decade and genre: most right guesses, then the better rate. */
  bestDecade: string | null;
  bestGenre: string | null;
}

export const decadeOf = (y: number) => (y >= 2000 ? `${y - (y % 10)}er` : `${String(y - (y % 10)).slice(2)}er`);

function count(t: Record<string, Tally>, key: string, ok: boolean) {
  const x = (t[key] ||= { right: 0, total: 0 });
  x.total++;
  if (ok) x.right++;
}

function best(t: Record<string, Tally>) {
  const list = Object.entries(t).filter(([, v]) => v.right > 0);
  list.sort(([, a], [, b]) => b.right - a.right || b.right / b.total - a.right / a.total);
  return list[0]?.[0] ?? null;
}

export function playerStats(S: State): PlayerStats[] {
  const out: PlayerStats[] = S.players.map(() => ({
    turns: 0, right: 0, bought: 0, skipped: 0, named: 0, calls: 0, steals: 0, decades: {}, genres: {}, bestDecade: null, bestGenre: null,
  }));
  for (const e of S.log || []) {
    const me = out[e.p];
    if (!me) continue;
    if (e.earned) me.named++;
    if (e.how === 'skip') {
      me.skipped++;
      continue;
    }
    if (e.how === 'buy') {
      me.bought++;
      continue;
    }
    const s = S.pool[e.song];
    me.turns++;
    if (e.ok) me.right++;
    count(me.decades, decadeOf(s.y), e.ok);
    if (s.g) count(me.genres, s.g, e.ok);
    for (const c of e.chal || []) {
      const o = out[c.pi];
      if (!o) continue;
      o.calls++;
      if (e.thief === c.pi) o.steals++;
      count(o.decades, decadeOf(s.y), c.ok);
      if (s.g) count(o.genres, s.g, c.ok);
    }
  }
  for (const p of out) {
    p.bestDecade = best(p.decades);
    p.bestGenre = best(p.genres);
  }
  return out;
}

export const rate = (t: Tally | { right: number; turns: number }) => {
  const total = 'total' in t ? t.total : t.turns;
  return total ? Math.round((100 * t.right) / total) : 0;
};
