import { beforeEach, expect, it, vi } from 'vitest';
import { newGame, pickName, play } from '../game/actions';
import { songPool } from '../game/rules';
import { gameRecord } from '../lib/record';
import { songKey } from '../lib/songKey';
import { S } from '../store';
import { people } from '../lib/people';
import { freeNames, history } from './history';

/* the real player needs a browser */
vi.mock('../audio/player', () => ({ isCurrent: () => false, position: () => 0, syncLevel: () => {}, stopAudio: () => {}, resetAudio: () => {}, playMystery: () => {} }));
vi.stubGlobal('window', { scrollTo: () => {} });

const sent = vi.fn();
let online = true;
vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
  if (!online) throw new Error('offline');
  sent(JSON.parse(init.body as string));
  return new Response('{}');
});

beforeEach(() => {
  online = true;
  sent.mockClear();
  S.sfx = false;
  S.mode = 'timeline';
  S.songPick = 'all';
  S.played.clear();
  S.roster = [{ name: 'A', char: 'disco' }, { name: 'B', char: 'dj' }];
  S.decks = [{ name: 'D', sub: '', on: true, songs: Array.from({ length: 10 }, (_, i) => ({ t: 'T' + i, a: 'A', y: 1980 + i, u: null, w: [] })) }];
});

const turn = () => {
  play('slot', 0);
  play('lock');
};

it('saves the game from the first revealed song on and leaves that song out next time', async () => {
  newGame(false);
  expect(gameRecord(S)).toBeNull();
  const song = S.pool[S.mystery!];
  turn();
  expect(history()[0]).toMatchObject({ id: S.game!.id, count: 1, end: null });
  await vi.waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  expect(sent.mock.calls[0][0].songs[0]).toMatchObject({ t: song.t });
  S.songPick = 'new';
  expect(songPool(S).map(songKey)).not.toContain(songKey(song));
  expect(songPool(S)).toHaveLength(9);
});

it('sends what was played offline later', async () => {
  online = false;
  newGame(false);
  turn();
  await new Promise((r) => setTimeout(r));
  online = true;
  play('earn');
  await vi.waitFor(() => expect(sent).toHaveBeenCalled());
  expect(sent.mock.lastCall![0]).toMatchObject({ id: S.game!.id, count: 1 });
});

it('marks a won game as finished before the award ceremony', () => {
  newGame(false);
  S.target = 1;
  turn();
  expect(gameRecord(S)!.end).not.toBeNull();
  S.target = 7;
});

it('does not start without enough new songs', () => {
  newGame(false);
  const id = S.game!.id;
  S.decks[0].songs.slice(2).forEach((s) => S.played.add(songKey(s)));
  S.songPick = 'new';
  newGame(true);
  expect(S.game!.id).toBe(id);
});

it('records drawn cards once', () => {
  S.mode = 'draw';
  newGame(false);
  play('flip');
  expect(play('flip')).toBe(false);
  expect(gameRecord(S)).toMatchObject({ count: 1, players: [], end: null });
});

it('adds up results per person and offers their names again', () => {
  S.roster = [{ name: 'Zoe', char: 'disco' }, { name: '', char: 'dj' }];
  newGame(false);
  S.target = 1;
  turn();
  S.target = 7;
  newGame(true);
  turn();
  const zoe = people(history()).find((p) => p.name === 'Zoe')!;
  expect(zoe).toMatchObject({ games: 2, turns: 2 });
  expect(people(history()).map((p) => p.name)).not.toContain('Person 2');
  /* taken by the first player, whatever the spelling */
  S.roster[0].name = 'zoe';
  expect(freeNames(1)).not.toContain('Zoe');
  expect(freeNames(0)).toContain('Zoe');
  /* a new name survives stepping away from it */
  S.roster[1].name = 'Neu';
  pickName('A', 1);
  expect(freeNames(1)).toContain('Neu');
});

it('does not start with the same name twice', () => {
  newGame(false);
  const id = S.game!.id;
  S.roster[1].name = 'a ';
  newGame(false);
  expect(S.game!.id).toBe(id);
});
