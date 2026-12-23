import { serve } from '@hono/node-server';
import { existsSync } from 'node:fs';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { searchMusicBrainz } from './years.ts';

const env = process.env;
const production = env.NODE_ENV === 'production';
if (production && !env.APP_PASSWORD) {
  console.error('APP_PASSWORD is not set. Refusing to run without password protection.');
  process.exit(1);
}

const origin = env.APP_ORIGIN?.replace(/\/$/, '');
const apple =
  env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY
    ? { teamId: env.APPLE_TEAM_ID, keyId: env.APPLE_KEY_ID, privateKey: env.APPLE_PRIVATE_KEY }
    : undefined;

const app = createApp({
  db: openDb(env.DATA_DIR || 'data'),
  search: (q) => searchMusicBrainz(q, `Songstar/1.0 ( ${origin || 'https://github.com'} )`),
  password: env.APP_PASSWORD,
  spotifyClientId: env.SPOTIFY_CLIENT_ID,
  apple,
  origin,
  dist: existsSync('dist/index.html') ? 'dist' : undefined,
});

const port = Number(env.PORT) || (production ? 3000 : 8787);
serve({ fetch: app.fetch, port, hostname: production ? '0.0.0.0' : '127.0.0.1' }, () => console.log('Songstar on port ' + port));
