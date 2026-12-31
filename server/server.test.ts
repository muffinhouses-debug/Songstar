import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { developerToken, normalizeKey } from './apple.ts';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { cleanTitle, createYearQueue, earliestYear } from './years.ts';
import { createRooms } from './rooms.ts';

const db = () => openDb(mkdtempSync(join(tmpdir(), 'songstar-')));

describe('password', () => {
  const app = () => createApp({ db: db(), search: async () => null, password: 'geheim', spotifyClientId: 'abc' });
  const login = (a: ReturnType<typeof app>, password: string) =>
    a.request('/login', { method: 'POST', body: new URLSearchParams({ password }) });

  it('locks the API and pages until logged in', async () => {
    const a = app();
    expect((await a.request('/api/config')).status).toBe(401);
    expect((await a.request('/')).status).toBe(401);
    expect((await a.request('/health')).status).toBe(200);
    expect((await login(a, 'falsch')).status).toBe(401);
    const cookie = (await login(a, 'geheim')).headers.get('set-cookie')!.split(';')[0];
    const res = await a.request('/api/config', { headers: { cookie } });
    expect(await res.json()).toEqual({ spotifyClientId: 'abc', apple: false });
    expect((await a.request('/api/config', { headers: { cookie: cookie + 'x' } })).status).toBe(401);
  });

  it('slows down guessing', async () => {
    const a = app();
    for (let i = 0; i < 20; i++) await login(a, 'x');
    expect((await login(a, 'geheim')).status).toBe(429);
  });
});

it('stores year corrections and rejects nonsense', async () => {
  const a = createApp({ db: db(), search: async () => null });
  const put = (body: unknown) => a.request('/api/fixes', { method: 'PUT', body: JSON.stringify(body) });
  expect((await put({ key: 'a|b', year: 1984 })).status).toBe(200);
  expect((await put({ key: 'a|b', year: 12 })).status).toBe(400);
  expect(await (await a.request('/api/fixes')).json()).toEqual({ 'a|b': 1984 });
});

it('stores games, keeps the newest state and lists the songs played', async () => {
  const a = createApp({ db: db(), search: async () => null });
  const put = (body: object, id = 'g1') => a.request('/api/games/' + id, { method: 'PUT', body: JSON.stringify(body) });
  const game = {
    id: 'g1', start: 1, saved: 5, end: null, mode: 'timeline', target: 7, count: 1,
    players: [{ name: 'A', char: 'dj', chips: 0, cards: [0, 1] }],
    stats: [{ turns: 1, right: 1, skipped: 0, named: 0, calls: 0, steals: 0, decades: { '90er': { right: 1, total: 1 } }, genres: {}, bestDecade: '90er', bestGenre: null }],
    songs: [{ t: 'Played', a: 'X', y: 1990 }, { t: 'Dealt', a: 'X', y: 1980 }],
    log: [{ p: 0, song: 0, how: 'guess', ok: true }],
  };
  expect((await put(game)).status).toBe(200);
  expect((await put({ ...game, saved: 9, end: 9 })).status).toBe(200);
  expect((await put({ ...game, saved: 6 })).status).toBe(200);
  expect((await put(game, 'other')).status).toBe(400);
  expect((await put({ ...game, stats: [] })).status).toBe(400);
  expect((await put({ ...game, log: [{ song: 7 }] })).status).toBe(400);
  const { songs: _, log: __, ...summary } = game;
  expect(await (await a.request('/api/games')).json()).toEqual({ games: [{ ...summary, saved: 9, end: 9 }], played: ['played|x'] });
});

it('takes the earliest release of the same song by the same artist', () => {
  const rec = (title: string, artist: string, date: string, score = 100) => ({
    title, score, 'first-release-date': date, 'artist-credit': [{ name: artist }],
  });
  expect(
    earliestYear({ t: 'Billie Jean - Remastered 2011', a: 'Michael Jackson' }, [
      rec('Billie Jean', 'Michael Jackson', '2011-01-01'),
      rec('Billie Jean', 'Michael Jackson', '1983-01-02'),
      rec('Billie Jean', 'Some Cover Band', '1970'),
      rec('Billie Jean (Reprise)', 'Michael Jackson', '1960'),
      rec('Billie Jean', 'Michael Jackson', '1900', 10),
    ]),
  ).toBe(1983);
  expect(cleanTitle('Heroes (2017 Remaster)')).toBe('Heroes');
});

it('looks songs up one after another and caches the answer', async () => {
  const search = vi.fn(async () => 1999);
  const ask = createYearQueue(db(), search, 1);
  expect(ask([{ t: 'a', a: 'b' }])).toEqual([{ key: 'a|b', year: null, pending: true }]);
  await new Promise((r) => setTimeout(r, 20));
  expect(ask([{ t: 'a', a: 'b' }])).toEqual([{ key: 'a|b', year: 1999, pending: false }]);
  expect(search).toHaveBeenCalledTimes(1);
});

it('drops songs a client no longer asks for, but not those of others', async () => {
  const seen: string[] = [];
  const ask = createYearQueue(db(), async (q) => (seen.push(q.t), 1999), 5);
  const list = (p: string) => [1, 2, 3].map((n) => ({ t: p + n, a: 'x' }));
  ask(list('old'), 'one');
  ask(list('other'), 'two');
  ask(list('new'), 'one');
  await vi.waitFor(() => expect(seen).toHaveLength(7));
  await new Promise((r) => setTimeout(r, 30));
  expect([...seen].sort()).toEqual(['new1', 'new2', 'new3', 'old1', 'other1', 'other2', 'other3']);
});

it('reports a song as failed after giving up', async () => {
  const search = vi.fn(async () => { throw new Error('503'); });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const ask = createYearQueue(db(), search, 0);
  ask([{ t: 'a', a: 'b' }]);
  await vi.waitFor(() => expect(search).toHaveBeenCalledTimes(10));
  await new Promise((r) => setTimeout(r, 20));
  expect(ask([{ t: 'a', a: 'b' }])[0]).toMatchObject({ pending: false, failed: true });
});

it('signs an Apple token from a key pasted into one line', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
  const oneLine = pem.replace(/\n/g, ' ');
  expect(normalizeKey(oneLine)).toBe(pem);
  const [h, p, s] = developerToken({ teamId: 'T', keyId: 'K', privateKey: oneLine }, 'https://x.test').split('.');
  expect(verify('sha256', Buffer.from(h + '.' + p), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))).toBe(true);
  expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toMatchObject({ iss: 'T', origin: ['https://x.test'] });
});

it('answers 404 for a script of another version instead of the index page', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'));
  writeFileSync(join(dist, 'index.html'), 'index');
  const a = createApp({ db: db(), search: async () => null, dist });
  expect((await a.request('/assets/index-old.js')).status).toBe(404);
  expect(await (await a.request('/controller')).text()).toBe('index');
});

describe('rooms for phones', () => {
  const setup = () => {
    const rooms = createRooms();
    const a = createApp({ db: db(), search: async () => null, password: 'geheim', rooms });
    return { rooms, a };
  };
  const login = async (a: ReturnType<typeof createApp>) =>
    (await a.request('/login', { method: 'POST', body: new URLSearchParams({ password: 'geheim' }) })).headers.get('set-cookie')!.split(';')[0];
  const json = (body: unknown, cookie: string) => ({ method: 'POST', body: JSON.stringify(body), headers: { cookie, 'content-type': 'application/json' } });

  it('lets only the logged-in big screen open a room', async () => {
    const { a } = setup();
    expect((await a.request('/api/room', { method: 'POST' })).status).toBe(401);
    const res = await a.request('/api/room', { method: 'POST', headers: { cookie: await login(a) } });
    const { code, key } = (await res.json()) as { code: string; key: string };
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(key.length).toBeGreaterThan(16);
  });

  it('lets a phone in through the QR code, to this room only', async () => {
    const { rooms, a } = setup();
    const room = rooms.create()!;
    expect((await a.request('/r/ZZZZZ')).status).toBe(404);
    const join = await a.request('/r/' + room.code.toLowerCase());
    expect(join.status).toBe(200);
    const cookie = join.headers.get('set-cookie')!.split(';')[0];
    expect((await a.request('/api/room/' + room.code, { headers: { cookie } })).status).toBe(200);
    expect((await a.request('/assets/x.js', { headers: { cookie } })).status).not.toBe(401);
    expect((await a.request('/api/config', { headers: { cookie } })).status).toBe(401);
    expect((await a.request('/api/room', { method: 'POST', headers: { cookie } })).status).toBe(401);
    const other = rooms.create()!;
    expect((await a.request('/api/room/' + other.code, { headers: { cookie } })).status).toBe(401);
    /* the host part needs the key */
    expect((await a.request(`/api/room/${room.code}/view?key=nope`, { method: 'PUT', body: '{}', headers: { cookie } })).status).toBe(404);
  });

  it('passes taps from the phone holding the seat on to the big screen', async () => {
    const { rooms, a } = setup();
    const room = rooms.create()!;
    const cookie = (await a.request('/r/' + room.code)).headers.get('set-cookie')!.split(';')[0];
    const got: [string, string][] = [];
    rooms.addHost(room, (e, d) => got.push([e, d]));
    const phone = 'phone-aaaa-1111';
    expect((await a.request(`/api/room/${room.code}/claim`, json({ phone, seat: 1 }, cookie))).status).toBe(200);
    expect(got.at(-1)).toEqual(['claims', JSON.stringify([{ seat: 1, online: false }])]);
    const act = async (body: unknown) => (await a.request(`/api/room/${room.code}/act`, json(body, cookie))).json();
    expect(await act({ phone, seat: 1, intent: { t: 'hitster' } })).toEqual({ ok: true });
    expect(got.at(-1)).toEqual(['act', JSON.stringify({ seat: 1, intent: { t: 'hitster' } })]);
    expect(await act({ phone, seat: 0, intent: { t: 'hitster' } })).toEqual({ ok: false });
    expect(await act({ phone: 'phone-bbbb-2222', seat: 1, intent: { t: 'hitster' } })).toEqual({ ok: false });
    expect(await act({ phone, seat: 1, intent: { t: 'delete-everything' } })).toEqual({ ok: false });
    expect(await act({ phone, seat: 1, intent: { t: 'gap', i: 2 } })).toEqual({ ok: true });
    /* another phone takes the seat over */
    await a.request(`/api/room/${room.code}/claim`, json({ phone: 'phone-bbbb-2222', seat: 1 }, cookie));
    expect(await act({ phone, seat: 1, intent: { t: 'hitster' } })).toEqual({ ok: false });
  });

  it('sends the view to phones and keeps it for those who come later', () => {
    const rooms = createRooms();
    const room = rooms.create()!;
    const early: string[] = [];
    rooms.addPhone(room, 'phone-aaaa-1111', (e, d) => e === 'view' && early.push(d));
    rooms.setView(room, '{"phase":"play"}');
    const late: string[] = [];
    const leave = rooms.addPhone(room, 'phone-bbbb-2222', (e, d) => e === 'view' && late.push(d));
    expect(early).toEqual(['{"phase":"play"}']);
    expect(late).toEqual(['{"phase":"play"}']);
    leave();
    expect(room.phones.size).toBe(1);
  });

  it('forgets rooms whose big screen is long gone', () => {
    let t = 0;
    const rooms = createRooms(() => t);
    const room = rooms.create()!;
    t = 13 * 3600_000;
    rooms.create();
    expect(rooms.get(room.code)).toBeUndefined();
  });
});
