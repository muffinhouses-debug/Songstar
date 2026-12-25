/* Turns the running game into a record that no longer needs the decks it was played with. */
import { isOver } from '../game/rules';
import { playerStats } from './stats';
import type { GameRecord, GameSummary, State } from '../types';

/** Null as long as no song has been played. */
export function gameRecord(S: State, now = Date.now()): GameRecord | null {
  if (!S.game || !S.log.length) return null;
  const songs: GameRecord['songs'] = [];
  const at = new Map<number, number>();
  const index = (id: number) => {
    if (!at.has(id)) {
      const { t, a, y, g } = S.pool[id];
      at.set(id, songs.push({ t, a, y, g }) - 1);
    }
    return at.get(id)!;
  };
  const log = S.log.map((e) => ({ ...e, song: index(e.song) }));
  const count = songs.length;
  const draw = S.mode === 'draw';
  /* the last card decides the game, even if nobody opens the award ceremony */
  const over = draw ? !S.deck.length : S.phase === 'end' || (S.phase === 'reveal' && isOver(S));
  return {
    ...S.game, end: over ? now : null, saved: now, mode: S.mode, target: S.target, count,
    players: draw ? [] : S.players.map((p) => ({ name: p.name, char: p.char, chips: p.chips, cards: p.cards.map(index) })),
    stats: draw ? [] : playerStats(S),
    songs, log,
  };
}

export function summary({ songs: _, log: __, ...rest }: GameRecord): GameSummary {
  return rest;
}
