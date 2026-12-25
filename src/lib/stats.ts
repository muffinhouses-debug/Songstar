/* Statistics for the end screen, computed from the game log. */
import type { PlayerStats, State, Tally } from '../types';

export type { PlayerStats, Tally };

export const decadeOf = (y: number) => (y >= 2000 ? `${y - (y % 10)}er` : `${String(y - (y % 10)).slice(2)}er`);

function count(t: Record<string, Tally>, key: string, ok: boolean) {
  const x = (t[key] ||= { right: 0, total: 0 });
  x.total++;
  if (ok) x.right++;
}

export function best(t: Record<string, Tally>) {
  const list = Object.entries(t).filter(([, v]) => v.right > 0);
  list.sort(([, a], [, b]) => b.right - a.right || b.right / b.total - a.right / a.total);
  return list[0]?.[0] ?? null;
}

export function addTallies(to: Record<string, Tally>, from: Record<string, Tally>) {
  for (const [k, v] of Object.entries(from)) {
    const x = (to[k] ||= { right: 0, total: 0 });
    x.right += v.right;
    x.total += v.total;
  }
}

export function playerStats(S: State): PlayerStats[] {
  const out: PlayerStats[] = S.players.map(() => ({
    turns: 0, right: 0, skipped: 0, named: 0, calls: 0, steals: 0, decades: {}, genres: {}, bestDecade: null, bestGenre: null,
  }));
  for (const e of S.log || []) {
    const me = out[e.p];
    if (!me) continue;
    if (e.earned) me.named++;
    if (e.how === 'skip') {
      me.skipped++;
      continue;
    }
    /* games saved by older versions can also contain bought cards */
    if (e.how !== 'guess') continue;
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
