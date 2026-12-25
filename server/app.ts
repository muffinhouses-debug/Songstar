import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie } from 'hono/cookie';
import { readFileSync } from 'node:fs';
import { developerToken, type AppleConfig } from './apple.ts';
import { createAuth, loginPage } from './auth.ts';
import type { Db } from './db.ts';
import { parseGame } from './games.ts';
import { createYearQueue, type Query } from './years.ts';

export interface Options {
  db: Db;
  search: (q: Query) => Promise<number | null>;
  password?: string;
  spotifyClientId?: string;
  apple?: AppleConfig;
  /** Public address, e.g. https://songstar.example.com */
  origin?: string;
  dist?: string;
}

export function createApp(o: Options) {
  const app = new Hono();
  const auth = o.password ? createAuth(o.password) : null;
  const ask = createYearQueue(o.db, o.search);
  let tries: number[] = [];

  app.use(bodyLimit({ maxSize: 512 * 1024 }));
  app.get('/health', (c) => c.text('ok'));

  if (auth) {
    app.post('/login', async (c) => {
      const now = Date.now();
      tries = tries.filter((t) => now - t < 60_000);
      if (tries.length >= 20) return c.text('Zu viele Versuche. Bitte warte eine Minute.', 429);
      const body = await c.req.parseBody();
      if (!auth.check(String(body.password || ''))) {
        tries.push(now);
        return c.html(loginPage(true), 401);
      }
      setCookie(c, 'songstar', auth.issue(), {
        httpOnly: true, sameSite: 'Lax', path: '/', maxAge: auth.maxAge,
        secure: (o.origin || '').startsWith('https:'),
      });
      return c.redirect('/', 303);
    });
    app.use(async (c, next) => {
      if (auth.valid(getCookie(c, 'songstar'))) return next();
      if (c.req.path.startsWith('/api/')) return c.json({ error: 'login' }, 401);
      return c.html(loginPage(false), 401);
    });
  }

  app.get('/api/config', (c) => c.json({ spotifyClientId: o.spotifyClientId || null, apple: !!o.apple }));

  app.get('/api/apple-token', (c) => {
    if (!o.apple) return c.json({ error: 'not configured' }, 404);
    try {
      c.header('Cache-Control', 'no-store');
      return c.json({ token: developerToken(o.apple, o.origin) });
    } catch (e) {
      console.error('Apple key unusable:', (e as Error).message);
      return c.json({ error: 'key' }, 500);
    }
  });

  app.get('/api/fixes', (c) => c.json(o.db.fixes()));
  app.put('/api/fixes', async (c) => {
    const { key, year } = await c.req.json<{ key: unknown; year: number | null }>();
    const ok = typeof key === 'string' && key.length < 600 && (year === null || (Number.isInteger(year) && year >= 1900 && year <= 2100));
    if (!ok) return c.json({ error: 'invalid' }, 400);
    o.db.setFix(key, year);
    return c.json({ ok: true });
  });

  app.get('/api/games', (c) => c.json(o.db.games()));
  app.put('/api/games/:id', async (c) => {
    const game = parseGame(await c.req.json().catch(() => null));
    if (!game || game.id !== c.req.param('id')) return c.json({ error: 'invalid' }, 400);
    o.db.saveGame(game);
    return c.json({ ok: true });
  });

  app.post('/api/years', async (c) => {
    const { songs, client = '' } = await c.req.json<{ songs: Query[]; client?: string }>();
    const valid = (s: Query) => typeof s?.t === 'string' && typeof s?.a === 'string' && s.t.length + s.a.length < 500;
    if (typeof client !== 'string' || client.length > 100 || !Array.isArray(songs) || songs.length > 1000 || !songs.every(valid)) return c.json({ error: 'invalid' }, 400);
    return c.json({ results: ask(songs, client) });
  });

  app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

  if (o.dist) {
    app.use(serveStatic({ root: o.dist }));
    /* a page looking for an update must not get the index page in place of a script */
    app.get('/assets/*', (c) => c.text('not found', 404, { 'Cache-Control': 'no-store' }));
    /* /callback and /controller are handled by the frontend */
    const index = readFileSync(o.dist + '/index.html', 'utf8');
    app.get('*', (c) => c.html(index));
  }
  return app;
}
