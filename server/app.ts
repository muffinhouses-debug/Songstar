import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie } from 'hono/cookie';
import { streamSSE } from 'hono/streaming';
import { readFileSync } from 'node:fs';
import { developerToken, type AppleConfig } from './apple.ts';
import { createAuth, loginPage } from './auth.ts';
import type { Db } from './db.ts';
import { parseGame } from './games.ts';
import { createRooms, isPhoneId, ROOM_HOURS, type Room, type Rooms, type Send } from './rooms.ts';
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
  rooms?: Rooms;
}

const ROOM_COOKIE = 'songstar_room';

/** A stream of server-sent events; `attach` returns what to do when it ends. */
function events(c: Parameters<typeof streamSSE>[0], attach: (send: Send) => () => void) {
  c.header('X-Accel-Buffering', 'no');
  return streamSSE(c, async (stream) => {
    const send: Send = (event, data) => void stream.writeSSE({ event, data }).catch(() => stream.abort());
    const detach = attach(send);
    let done = false;
    const end = () => {
      if (!done) detach();
      done = true;
    };
    stream.onAbort(end);
    /* proxies close streams that stay silent */
    while (!stream.aborted && !stream.closed) {
      await stream.sleep(20_000);
      if (!stream.aborted) await stream.writeSSE({ event: 'ping', data: '' }).catch(() => stream.abort());
    }
    end();
  });
}

export function createApp(o: Options) {
  const app = new Hono();
  const auth = o.password ? createAuth(o.password) : null;
  const ask = createYearQueue(o.db, o.search);
  const rooms = o.rooms ?? createRooms();
  const index = o.dist ? readFileSync(o.dist + '/index.html', 'utf8') : null;
  let tries: number[] = [];

  app.use(bodyLimit({ maxSize: 512 * 1024 }));
  app.get('/health', (c) => c.text('ok'));

  /* a phone joins through the QR code without the password; the cookie lets it load the page and reach this room only */
  app.get('/r/:code', (c) => {
    const room = rooms.get(c.req.param('code'));
    if (!room) return c.html(roomMissing, 404);
    setCookie(c, ROOM_COOKIE, room.code, {
      httpOnly: true, sameSite: 'Lax', path: '/', maxAge: ROOM_HOURS * 3600,
      secure: (o.origin || '').startsWith('https:'),
    });
    return index ? c.html(index) : c.text('Songstar ' + room.code);
  });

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
      const room = rooms.get(getCookie(c, ROOM_COOKIE) || '');
      const path = c.req.path;
      if (room && (path.startsWith(`/api/room/${room.code}/`) || path === `/api/room/${room.code}` || (!path.startsWith('/api/') && path !== '/'))) return next();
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

  /* ----- rooms: the host ----- */
  const hostRoom = (c: { req: { param: (k: 'code') => string; query: (k: 'key') => string | undefined } }) =>
    rooms.resume(c.req.param('code').toUpperCase(), c.req.query('key'));

  app.post('/api/room', (c) => {
    const room = rooms.create();
    return room ? c.json({ code: room.code, key: room.key }) : c.json({ error: 'full' }, 503);
  });
  app.post('/api/room/:code/resume', (c) => {
    const code = c.req.param('code').toUpperCase();
    const ok = hostRoom(c) || rooms.restore(code, c.req.query('key'));
    return ok ? c.json({ ok: true }) : c.json({ error: 'gone' }, 404);
  });
  app.get('/api/room/:code/host', (c) => {
    const room = hostRoom(c);
    return room ? events(c, (send) => rooms.addHost(room, send)) : c.json({ error: 'gone' }, 404);
  });
  app.delete('/api/room/:code', (c) => {
    const room = hostRoom(c);
    if (room) rooms.close(room);
    return c.json({ ok: true });
  });
  app.put('/api/room/:code/view', async (c) => {
    const room = hostRoom(c);
    if (!room) return c.json({ error: 'gone' }, 404);
    const view = await c.req.text();
    if (view.length > 64 * 1024 || !view.startsWith('{')) return c.json({ error: 'invalid' }, 400);
    rooms.setView(room, view);
    return c.json({ ok: true });
  });

  /* ----- rooms: the phones ----- */
  const phoneRoom = (code: string): Room | undefined => rooms.get(code);
  app.get('/api/room/:code', (c) => (phoneRoom(c.req.param('code')) ? c.json({ ok: true }) : c.json({ error: 'gone' }, 404)));
  app.get('/api/room/:code/events', (c) => {
    const room = phoneRoom(c.req.param('code'));
    const phone = c.req.query('phone');
    if (!room) return c.json({ error: 'gone' }, 404);
    if (!isPhoneId(phone)) return c.json({ error: 'invalid' }, 400);
    return events(c, (send) => rooms.addPhone(room, phone, send));
  });
  app.post('/api/room/:code/claim', async (c) => {
    const room = phoneRoom(c.req.param('code'));
    if (!room) return c.json({ error: 'gone' }, 404);
    const { phone, seat } = await c.req.json<{ phone: unknown; seat: unknown }>().catch(() => ({ phone: null, seat: null }));
    if (!isPhoneId(phone) || !rooms.claim(room, phone, seat)) return c.json({ error: 'invalid' }, 400);
    return c.json({ ok: true });
  });
  app.post('/api/room/:code/act', async (c) => {
    const room = phoneRoom(c.req.param('code'));
    if (!room) return c.json({ error: 'gone' }, 404);
    const { phone, seat, intent } = await c.req.json<{ phone: unknown; seat: unknown; intent: unknown }>().catch(() => ({ phone: null, seat: null, intent: null }));
    if (!isPhoneId(phone)) return c.json({ error: 'invalid' }, 400);
    /* false when the seat is not this phone's or the big screen is not connected; the phone says so */
    return c.json({ ok: rooms.act(room, phone, seat, intent) });
  });

  app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

  if (o.dist) {
    app.use(serveStatic({ root: o.dist }));
    /* a page looking for an update must not get the index page in place of a script */
    app.get('/assets/*', (c) => c.text('not found', 404, { 'Cache-Control': 'no-store' }));
    /* /callback and /controller are handled by the frontend */
    app.get('*', (c) => c.html(index!));
  }
  return app;
}

const roomMissing = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Songstar</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2b35e6;color:#fff;font:18px/1.5 system-ui,sans-serif;text-align:center;padding:24px}</style></head>
<body><main><h1>Raum nicht gefunden</h1><p>Das Spiel ist vorbei oder der Code ist falsch.<br>Scann den QR-Code am großen Bildschirm nochmal.</p></main></body></html>`;
