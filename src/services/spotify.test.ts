import { beforeEach, expect, it, vi } from 'vitest';
import type { Song } from '../types';

const KEY = 'songstar-spotify-v1';
const saved = new Map<string, string>();
let opened: object = {};
const stored = () => JSON.parse(saved.get(KEY) || 'null');
const answer = (status: number, body: unknown) => vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));

/** The app opened with an access token that ran out while it was closed. */
async function open(fetch: unknown) {
  vi.resetModules();
  saved.set(KEY, JSON.stringify({ access: 'old', refresh: 'r1', until: 1 }));
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('location', { pathname: '/', search: '', origin: 'https://x.test' });
  opened = {};
  vi.stubGlobal('window', opened);
  vi.stubGlobal('document', { createElement: () => ({}), head: { append() {} } });
  vi.stubGlobal('navigator', { locks: { request: (_: string, work: () => unknown) => Promise.resolve().then(work) } });
  /* retries without the wait */
  vi.stubGlobal('setTimeout', (work: () => void) => void Promise.resolve().then(work));
  vi.stubGlobal('fetch', fetch);
  const mod = await import('./spotify');
  await mod.spotify.init('client');
  return mod;
}

beforeEach(() => {
  saved.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

it('stays signed in when the refresh fails temporarily', async () => {
  const offline = vi.fn(async () => {
    throw new TypeError('Failed to fetch');
  });
  for (const fetch of [offline, answer(503, '<html>'), answer(429, {})]) {
    const { spotify, accessToken } = await open(fetch);
    expect(spotify.status.connected).toBe(true);
    expect(stored().refresh).toBe('r1');
    vi.stubGlobal('fetch', answer(200, { access_token: 'new', refresh_token: 'r2', expires_in: 3600 }));
    expect(await accessToken()).toBe('new');
    expect(stored().refresh).toBe('r2');
  }
});

it('asks for a new sign-in once Spotify rejects the refresh token', async () => {
  const { spotify } = await open(answer(400, { error: 'invalid_grant' }));
  expect(spotify.status.connected).toBe(false);
  expect(spotify.status.error).toContain('neu an');
  expect(stored()).toBeNull();
});

it('uses the token another tab has already refreshed', async () => {
  const { accessToken } = await open(answer(503, ''));
  const fetch = answer(500, '');
  vi.stubGlobal('fetch', fetch);
  saved.set(KEY, JSON.stringify({ access: 'other', refresh: 'r9', until: Date.now() + 1e6 }));
  expect(await accessToken()).toBe('other');
  expect(fetch).not.toHaveBeenCalled();
});

const song = { t: 'Song', a: 'Artist', y: 2000, u: null, w: [], sp: 'spotify:track:1' } as unknown as Song;
const fresh = { access_token: 'new', refresh_token: 'r2', expires_in: 3600 };

it('repeats a request that Spotify answers with 502', async () => {
  const { spotify } = await open(answer(200, fresh));
  const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 502 })).mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  await spotify.engine.play(song, 0);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('gives up after a few tries and never repeats a rejected request', async () => {
  const { spotify } = await open(answer(200, fresh));
  for (const [status, calls] of [[502, 4], [404, 1]]) {
    const fetch = answer(status, '');
    vi.stubGlobal('fetch', fetch);
    await expect(spotify.engine.play(song, 0)).rejects.toThrow(String(status));
    expect(fetch).toHaveBeenCalledTimes(calls);
  }
});

it('does not start a song late once the game has paused it', async () => {
  const { spotify } = await open(answer(200, fresh));
  const fetch = vi.fn(async () => {
    spotify.engine.pause();
    return new Response('', { status: 502 });
  });
  vi.stubGlobal('fetch', fetch);
  await expect(spotify.engine.play(song, 0)).rejects.toThrow('502');
  expect(fetch).toHaveBeenCalledTimes(1);
});

/** A song started on a fake Spotify player, whose state the test controls. */
async function playing() {
  const { spotify } = await open(answer(200, fresh));
  const { S } = await import('../store');
  vi.unstubAllGlobals();
  vi.useFakeTimers();
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  const now = { paused: false, loading: false, position: 0, duration: 200_000 };
  const player = {
    addListener() {},
    connect() {},
    activateElement() {},
    pause: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    getCurrentState: async () => ({ ...now }),
  };
  const w = opened as any;
  w.Spotify = { Player: function () { return player; } };
  vi.stubGlobal('window', w);
  w.onSpotifyWebPlaybackSDKReady();
  await spotify.engine.play(song, 0);
  const run = async (seconds: number, moving: boolean) => {
    for (let i = 0; i < seconds; i++) {
      if (moving) now.position += 1000;
      await vi.advanceTimersByTimeAsync(1000);
    }
  };
  return { spotify, S, fetch, now, player, run };
}

it('leaves a song alone that plays', async () => {
  const { fetch, player, run } = await playing();
  await run(60, true);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(player.resume).not.toHaveBeenCalled();
});

it('resumes a song that pauses by itself right after the start', async () => {
  const { now, player, run } = await playing();
  await run(5, true);
  now.paused = true;
  await run(4, false);
  expect(player.resume).toHaveBeenCalledTimes(1);
});

it('restarts a stuck song where it stopped, then reports it', async () => {
  const { S, spotify, fetch, run } = await playing();
  await run(5, true);
  await run(4, false);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(fetch.mock.calls[1][1].body)).position_ms).toBe(5000);
  /* the progress bar stands still too */
  expect(spotify.engine.time()).toBeLessThan(6.1);
  await run(12, false);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(S.aerr).toBe(true);
  expect(S.perr).toContain('nicht weiter');
});

it('respects a pause by the player, a late pause from outside and the end of the song', async () => {
  const inGame = await playing();
  await inGame.run(5, true);
  await inGame.spotify.engine.pause();
  inGame.now.paused = true;
  await inGame.run(10, false);
  expect(inGame.player.resume).not.toHaveBeenCalled();
  vi.useRealTimers();

  const outside = await playing();
  await outside.run(30, true);
  outside.now.paused = true;
  await outside.run(10, false);
  expect(outside.player.resume).not.toHaveBeenCalled();
  vi.useRealTimers();

  const end = await playing();
  end.now.position = 190_000;
  await end.run(8, true);
  Object.assign(end.now, { paused: true, position: 0 });
  await end.run(10, false);
  expect(end.player.resume).not.toHaveBeenCalled();
  expect(end.fetch).toHaveBeenCalledTimes(1);
});

it('waits for the old song to pause before it starts the next', async () => {
  const { spotify, fetch, player } = await playing();
  let paused = () => {};
  player.pause.mockImplementation(() => new Promise<void>((done) => (paused = done)));
  spotify.engine.pause();
  const next = spotify.engine.play(song, 0);
  await vi.advanceTimersByTimeAsync(200);
  expect(fetch).toHaveBeenCalledTimes(1);
  paused();
  await next;
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('gives a song that is still loading more time', async () => {
  const { fetch, now, run } = await playing();
  now.loading = true;
  await run(6, false);
  expect(fetch).toHaveBeenCalledTimes(1);
  await run(3, false);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('hands the player over to the next version', async () => {
  const { spotify } = await open(answer(200, fresh));
  const heard = new Set<unknown>();
  const player = { addListener: (_: string, f: unknown) => heard.add(f), removeListener: (_: string, f: unknown) => heard.delete(f), connect() {} };
  const w = opened as any;
  w.Spotify = { Player: function () { return player; } };
  const [first, second] = [new AbortController(), new AbortController()];
  spotify.start(first.signal);
  w.onSpotifyWebPlaybackSDKReady();
  const before = [...heard];
  expect(before.length).toBeGreaterThan(0);
  first.abort();
  expect(heard.size).toBe(0);
  spotify.start(second.signal);
  expect(heard.size).toBe(before.length);
  expect(before.some((f) => heard.has(f))).toBe(false);
  second.abort();
});
