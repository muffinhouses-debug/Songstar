/* Apple Music with MusicKit JS. The developer token comes from our server. */
import type { Engine } from '../audio/player';
import { audioSignal } from '../audio/signal';
import { keep } from '../live/keep';
import { emit } from '../store';
import type { Song } from '../types';
import { addDeck, type Playlist } from './library';
import { pickMatch, searchArtist, searchTitle } from './match';

const status = keep('apple-status', () => ({ available: false, connected: false, busy: false, error: '', playlists: [] as Playlist[] }));
const M = keep('apple', () => ({ music: null as any }));
let running: AbortSignal | undefined;

async function guard(work: () => Promise<void>) {
  status.busy = true;
  status.error = '';
  emit();
  try {
    await work();
  } catch (e) {
    status.error = (e as Error).message || 'Apple Music antwortet nicht.';
  }
  status.busy = false;
  emit();
}

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).MusicKit) return resolve();
    document.addEventListener('musickitloaded', () => resolve(), { once: true });
    const script = document.createElement('script');
    script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    script.onerror = () => reject(new Error('Apple Music konnte nicht geladen werden.'));
    document.head.append(script);
  });
}

/* MusicKit puts title and artist into the system's media controls. */
function hideTitle() {
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Verdeckter Song', artist: 'Hitster' });
}

async function setup() {
  if (M.music) return;
  const res = await fetch('/api/apple-token');
  if (!res.ok) throw new Error('Der Server kann kein Apple-Token erzeugen. Prüfe den Schlüssel.');
  const { token } = await res.json();
  await loadScript();
  M.music = await (window as any).MusicKit.configure({ developerToken: token, app: { name: 'Songstar', build: '1.0' } });
  listen();
}

function listen() {
  const music = M.music;
  const events: Record<string, () => void> = {
    playbackStateDidChange() {
      hideTitle();
      audioSignal.emit();
    },
    nowPlayingItemDidChange: () => void setTimeout(hideTitle),
  };
  for (const [ev, f] of Object.entries(events)) {
    music.addEventListener(ev, f);
    running?.addEventListener('abort', () => music.removeEventListener(ev, f));
  }
}

/** Called by every version; after an update it listens to the player that is already there. */
function start(signal: AbortSignal) {
  running = signal;
  if (M.music) listen();
}

/** All pages of an Apple Music API collection. */
async function collect(path: string, query: Record<string, unknown> = {}) {
  const all: any[] = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    let body: any;
    try {
      body = (await M.music.api.music(path, { ...query, limit: 100, offset })).data;
    } catch (e) {
      /* an empty playlist and the end of a list both answer 404 */
      if (all.length || /404|not.?found/i.test(String((e as Error).message))) break;
      throw e;
    }
    all.push(...(body.data || []));
    if (!body.next) break;
  }
  return all;
}

export function toSong(t: any): Song | null {
  const a = t.attributes || {};
  const catalog = t.relationships?.catalog?.data?.[0];
  const id = a.playParams?.catalogId || catalog?.id || (t.type === 'songs' ? t.id : null);
  if (!id || !a.name) return null;
  const c = catalog?.attributes || a;
  const year = Number(String(c.releaseDate || a.releaseDate || '').slice(0, 4));
  return {
    t: a.name,
    a: a.artistName,
    y: year >= 1900 ? year : null,
    u: null,
    w: [],
    am: String(id),
    dur: Math.round((a.durationInMillis || 0) / 1000),
    isrc: c.isrc,
    img: (a.artwork || c.artwork)?.url?.replace('{w}x{h}', '600x600'),
    g: (c.genreNames || a.genreNames)?.find((n: string) => n !== 'Music'),
  };
}

async function connect() {
  await guard(async () => {
    await setup();
    await M.music.authorize();
    status.connected = true;
    const lists = await collect('/v1/me/library/playlists');
    status.playlists = lists.map((p) => ({ id: p.id, name: p.attributes.name }));
  });
}

function load(name: string, items: any[]) {
  const songs = items.map(toSong).filter((s): s is Song => !!s);
  if (!songs.length) throw new Error('In dieser Playlist sind keine abspielbaren Songs.');
  addDeck(name, 'Apple-Music-Playlist', songs, 'apple');
}

function loadPlaylist(id: string, name?: string) {
  return guard(async () => load(name || 'Apple Music', await collect(`/v1/me/library/playlists/${id}/tracks`, { include: 'catalog' })));
}

/** A shared link such as https://music.apple.com/de/playlist/name/pl.abc123 */
export const parseLink = (v: string) => {
  const m = v.match(/music\.apple\.com\/([a-z]{2})\/playlist\/(?:[^/]+\/)?(pl\.[\w.-]+)/i);
  return m ? { storefront: m[1], id: m[2] } : null;
};

function loadLink(link: { storefront: string; id: string }) {
  return guard(async () => {
    const base = `/v1/catalog/${link.storefront}/playlists/${link.id}`;
    const meta = (await M.music.api.music(base)).data.data[0];
    load(meta.attributes.name, await collect(base + '/tracks'));
  });
}

const engine: Engine = {
  ready: () => status.connected && !!M.music,
  async resolve(song) {
    if (song.am) return;
    const term = `${searchTitle(song.t)} ${searchArtist(song.a)}`;
    const res = await M.music.api.music('/v1/catalog/{{storefrontId}}/search', { term, types: 'songs', limit: 10 });
    const hit = pickMatch(song, (res.data.results.songs?.data || []) as any[], (s) => ({ t: s.attributes.name, artists: s.attributes.artistName }));
    if (!hit) throw new Error('Apple Music findet diesen Song nicht.');
    song.am = hit.id;
    song.dur = Math.round((hit.attributes.durationInMillis || 0) / 1000);
  },
  async play(song, start) {
    await M.music.setQueue({ song: song.am });
    await M.music.play();
    hideTitle();
    if (start) await M.music.seekToTime(start);
  },
  toggle: () => void (M.music.isPlaying ? M.music.pause() : M.music.play()),
  pause: () => {
    if (M.music?.isPlaying) M.music.pause();
  },
  seek: (t) => void M.music.seekToTime(t),
  time: () => M.music?.currentPlaybackTime ?? 0,
  duration: () => M.music?.currentPlaybackDuration || NaN,
  playing: () => !!M.music?.isPlaying,
  setLevel(level) {
    if (M.music && M.music.volume !== level) M.music.volume = level;
  },
};

async function init(enabled: boolean) {
  status.available = enabled;
  emit();
  if (!enabled) return;
  /* reconnect silently if this browser is already authorised */
  try {
    await setup();
    if (M.music.isAuthorized) await connect();
  } catch (e) {
    status.error = (e as Error).message;
    emit();
  }
}

export const apple = { status, engine, start, init, connect, loadPlaylist, loadLink };
