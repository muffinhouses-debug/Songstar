/* Results per person over all saved games. A person is recognised by their name. */
import { ranking } from '../game/rules';
import type { GameSummary } from '../types';
import { addTallies, best, type Tally } from './stats';

export interface Person {
  name: string;
  games: number;
  wins: number;
  turns: number;
  right: number;
  named: number;
  steals: number;
  decades: Record<string, Tally>;
  bestDecade: string | null;
}

export const nameKey = (name: string) => name.trim().toLowerCase();
/** The stand-in for an empty name field, which says nothing about who it was. */
const isPlaceholder = (name: string) => !name.trim() || /^person \d+$/i.test(name.trim());

/** Everyone who ever played, the most successful first. Takes the games with the latest first, whose spelling of a name wins. */
export function people(games: GameSummary[]): Person[] {
  const all = new Map<string, Person>();
  for (const g of games) {
    const winners = g.end === null ? [] : ranking(g).filter((p) => p.rank === 1).map((p) => nameKey(p.name));
    g.players.forEach((p, i) => {
      if (isPlaceholder(p.name)) return;
      const key = nameKey(p.name);
      if (!all.has(key)) all.set(key, { name: p.name.trim(), games: 0, wins: 0, turns: 0, right: 0, named: 0, steals: 0, decades: {}, bestDecade: null });
      const x = all.get(key)!;
      x.games++;
      if (winners.includes(key)) x.wins++;
      const st = g.stats[i];
      x.turns += st.turns;
      x.right += st.right;
      x.named += st.named;
      x.steals += st.steals;
      addTallies(x.decades, st.decades);
    });
  }
  const list = [...all.values()];
  for (const p of list) p.bestDecade = best(p.decades);
  return list.sort((a, b) => b.wins - a.wins || b.games - a.games || a.name.localeCompare(b.name, 'de'));
}

/** Whether two players have the same name, which would mix up their results. */
export function hasTwins(names: string[]) {
  const keys = names.filter((n) => n.trim()).map(nameKey);
  return new Set(keys).size < keys.length;
}
