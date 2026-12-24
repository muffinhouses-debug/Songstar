import { beforeEach, expect, it, vi } from 'vitest';
import type { Song } from '../types';

const KEY = 'songstar-spotify-v1';
const saved = new Map<string, string>();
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
  vi.stubGlobal('window', {});
  vi.stubGlobal('document', { createElement: () => ({}), head: { append() {} } });
  vi.stubGlobal('navigator', { locks: { request: (_: string, work: () => unknown) => Promise.resolve().then(work) } });
  /* retries without the wait */
  vi.stubGlobal('setTimeout', (work: () => void) => void Promise.resolve().then(work));
  vi.stubGlobal('fetch', fetch);
  const mod = await import('./spotify');
  await mod.spotify.init('client');
  return mod;
}

beforeEach(() => saved.clear());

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
