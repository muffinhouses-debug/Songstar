import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Song } from '../types';

const song = (t: string, y = 2011): Song => ({ t, a: 'x', y, u: null, w: [] });
let requests: string[][];
let answers: Record<string, number | null>;

async function open() {
  vi.resetModules();
  const { S } = await import('../store');
  const { addDeck } = await import('./library');
  const { toggleDeck } = await import('../game/actions');
  const years = await import('./years');
  return { S, addDeck, toggleDeck, ...years };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  answers = {};
  const saved = new Map<string, string>();
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('window', {});
  vi.stubGlobal('Audio', class { addEventListener() {} pause() {} });
  vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => {
    const { songs } = JSON.parse(init.body as string);
    requests.push(songs.map((s: Song) => s.t));
    return Response.json({ results: songs.map((s: Song) => ({ year: answers[s.t] ?? null, pending: !(s.t in answers) })) });
  }));
});
afterEach(() => vi.useRealTimers());

it('stops the unfinished run when another playlist is picked, and resumes it on return', async () => {
  const { S, addDeck, toggleDeck, yearStatus } = await open();
  answers = { a1: 1983 };
  addDeck('A', '', [song('a1'), song('a2')]);
  await settle();
  expect(yearStatus.open).toBe(1);
  addDeck('B', '', [song('b1')]);
  await vi.advanceTimersByTimeAsync(9000);
  expect(requests[0]).toEqual(['a1', 'a2']);
  expect(requests.length).toBeGreaterThan(2);
  expect(requests.slice(1).every((r) => r.join() === 'b1')).toBe(true);

  const [b, a] = S.decks;
  toggleDeck(b, false);
  toggleDeck(a, true);
  expect(a.songs[0]).toMatchObject({ y: 1983, mb: 1983 });
  await settle();
  expect(requests.at(-1)).toEqual(['a2']);
});

it('keeps found years when a playlist is loaded again and after a reload', async () => {
  const first = await open();
  answers = { a1: 1983, b1: 1990 };
  first.addDeck('A', '', [song('a1')]);
  await settle();
  first.addDeck('B', '', [song('b1')]);
  await settle();
  const { S, addDeck, syncYears } = await open();
  expect(S.decks.filter((d) => d.on).map((d) => d.name)).toEqual(['B']);
  requests = [];
  await syncYears();
  addDeck('A', '', [song('a1')]);
  expect(S.decks[0].songs[0].y).toBe(1983);
  await settle();
  expect(requests).toEqual([]);
});

it('tells the server to stop when nothing is left to check', async () => {
  const { S, addDeck, toggleDeck, yearStatus } = await open();
  addDeck('A', '', [song('a1')]);
  await settle();
  toggleDeck(S.decks[0], false);
  await settle();
  expect(requests.at(-1)).toEqual([]);
  expect(yearStatus.open).toBe(0);
});

it('passes a year found during a game on to songs that are still face down', async () => {
  const { S, updatePool } = await open();
  S.pool = ['hidden', 'playing', 'seen'].map((t) => ({ ...song(t), y: 2011, pl: '' }));
  Object.assign(S, { phase: 'play', deck: [0], mystery: 1 });
  updatePool(new Map(['hidden|x', 'playing|x', 'seen|x'].map((k) => [k, 1978])), {});
  expect(S.pool.map((s) => s.y)).toEqual([1978, 1978, 2011]);
  expect(S.pool[2]).toMatchObject({ mb: 1978, check: true });
});
