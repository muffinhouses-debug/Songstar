/* Spotify: login with PKCE, playlists over the Web API, playback with the Web Playback SDK.
   Tokens stay in this browser. */
import type { Engine } from '../audio/player';
import { audioSignal } from '../audio/signal';
import { keep } from '../live/keep';
import { S, emit } from '../store';
import type { Song } from '../types';
import { addDeck, type Playlist } from './library';
import { pickMatch, searchArtist, searchTitle } from './match';

const TOKEN_KEY = 'songstar-spotify-v1';
const VERIFIER_KEY = 'songstar-spotify-verifier';
const SCOPES = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state playlist-read-private playlist-read-collaborative';

interface Token {
  access: string;
  refresh: string;
  until: number;
}

const NORMAL_VOLUME = 0.8;

const M = keep('spotify', () => ({
  clientId: '',
  token: null as Token | null,
  refreshing: null as Promise<void> | null,
  /** The SDK script is on the page, though perhaps still loading. */
  sdk: false,
  player: null as any,
  deviceId: '',
  state: null as { paused: boolean; position: number; duration: number; at: number } | null,
  session: null as Session | null,
  /** The track started last, for going on after a pause. */
  current: '',
  /* Counts up with every play and pause, so a retry never starts a song the game has moved on from. */
  playRequest: 0,
  pausing: undefined as Promise<unknown> | undefined,
  level: 1,
  /** Volume to go back to; someone may have changed it in the Spotify app. */
  fullVolume: NORMAL_VOLUME,
  volumeChange: Promise.resolve() as Promise<unknown>,
}));
let running: AbortSignal | undefined;
let watching: ReturnType<typeof setInterval> | undefined;

export const status = keep('spotify-status', () => ({ available: false, connected: false, ready: false, busy: false, error: '', playlists: [] as Playlist[] }));

const redirectUri = () => location.origin + '/callback';

function store(t: Token | null) {
  M.token = t;
  status.connected = !!t;
  if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
  else localStorage.removeItem(TOKEN_KEY);
}

function load(): Token | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
  } catch {
    return null;
  }
}

const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function login() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  location.assign(
    'https://accounts.spotify.com/authorize?' +
      new URLSearchParams({ client_id: M.clientId, response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge }),
  );
}

const RETRY_AFTER = [500, 1000, 2000];

/* Spotify now and then answers a valid request with 502 or another 5xx, and the same request works a moment later.
   Only for requests that may safely run twice. */
async function retrying(request: () => Promise<Response>, wanted = () => true) {
  let res = await request();
  for (const ms of RETRY_AFTER) {
    if (res.status < 500) break;
    await new Promise((done) => setTimeout(done, ms));
    if (!wanted()) break;
    res = await request();
  }
  return res;
}

const failure = (status: number) =>
  new Error(status >= 500 ? `Spotify hat gerade eine Störung (Fehler ${status}). Versuch es gleich noch einmal.` : 'Spotify antwortet mit Fehler ' + status);

/** Spotify no longer accepts the refresh token: expired after six months, or access was revoked. */
class SignInExpired extends Error {}

async function requestToken(params: Record<string, string>) {
  let res: Response;
  try {
    const request = () => fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: M.clientId, ...params }) });
    /* a sign-in code works only once */
    res = await (params.grant_type === 'refresh_token' ? retrying(request) : request());
  } catch {
    throw new Error('Spotify ist gerade nicht erreichbar.');
  }
  const body = await res.json().catch(() => ({}));
  if (body.error === 'invalid_grant') throw new SignInExpired('Die Spotify-Anmeldung ist abgelaufen. Bitte melde dich neu an.');
  if (!res.ok || !body.access_token) throw body.error_description ? new Error(body.error_description) : failure(res.status);
  store({ access: body.access_token, refresh: body.refresh_token || params.refresh_token, until: Date.now() + (body.expires_in - 60) * 1000 });
}

/* Each refresh can replace the refresh token, so tabs take turns and pick up what another tab stored. */
const refresh = () =>
  navigator.locks.request(TOKEN_KEY, async () => {
    M.token = load();
    status.connected = !!M.token;
    if (!M.token || Date.now() <= M.token.until) return;
    try {
      await requestToken({ grant_type: 'refresh_token', refresh_token: M.token.refresh });
    } catch (e) {
      /* any other failure is temporary and must not sign the user out */
      if (e instanceof SignInExpired) store(null);
      throw e;
    }
  });

export async function accessToken() {
  if (M.token && Date.now() > M.token.until) {
    M.refreshing ||= refresh().finally(() => {
      M.refreshing = null;
      emit();
    });
    await M.refreshing;
  }
  if (!M.token) throw new Error('Nicht bei Spotify angemeldet.');
  return M.token.access;
}

async function api(path: string, init: RequestInit = {}, wanted?: () => boolean) {
  const headers = { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json' };
  const res = await retrying(() => fetch('https://api.spotify.com/v1' + path, { ...init, headers }), wanted);
  if (res.status === 403)
    throw new Error(path.startsWith('/playlists')
      ? 'Spotify gibt diese Playlist nicht heraus. Es geht nur mit eigenen oder gemeinsamen Playlists.'
      : 'Spotify lehnt ab. Ist dein Konto in der App freigeschaltet und hat es Premium?');
  if (!res.ok) throw failure(res.status);
  const text = await res.text();
  return text && res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null;
}

async function guard(work: () => Promise<void>) {
  status.busy = true;
  status.error = '';
  emit();
  try {
    await work();
  } catch (e) {
    status.error = (e as Error).message;
  }
  status.busy = false;
  emit();
}

async function fetchPlaylists() {
  const all: Playlist[] = [];
  for (let offset = 0; offset < 500; offset += 50) {
    const page = await api(`/me/playlists?limit=50&offset=${offset}`);
    for (const p of page.items) if (p) all.push({ id: p.id, name: p.name, count: (p.items ?? p.tracks)?.total });
    if (!page.next) break;
  }
  status.playlists = all;
}

export function toSong(t: any): Song | null {
  if (!t?.uri?.startsWith('spotify:track:') || t.is_local) return null;
  const year = Number(String(t.album?.release_date || '').slice(0, 4));
  return {
    t: t.name,
    a: t.artists.map((x: any) => x.name).join(', '),
    y: year >= 1900 ? year : null,
    u: 'https://open.spotify.com/track/' + t.id,
    w: [],
    sp: t.uri,
    dur: Math.round(t.duration_ms / 1000),
    isrc: t.external_ids?.isrc,
    img: t.album?.images?.[0]?.url,
  };
}

export const playlistId = (v: string) => v.match(/playlist[:/]([A-Za-z0-9]{22})/)?.[1] || (/^[A-Za-z0-9]{22}$/.test(v.trim()) ? v.trim() : null);

function loadPlaylist(id: string, name?: string) {
  return guard(async () => {
    const title = name || (await api(`/playlists/${id}`)).name;
    const songs: Song[] = [];
    for (let offset = 0; offset < 1000; offset += 50) {
      const page = await api(`/playlists/${id}/items?limit=50&offset=${offset}`);
      for (const entry of page.items) {
        const s = toSong(entry.item ?? entry.track);
        if (s) songs.push(s);
      }
      if (!page.next) break;
    }
    if (!songs.length) throw new Error('In dieser Playlist sind keine abspielbaren Songs.');
    addDeck(title, 'Spotify-Playlist', songs);
  });
}

/* ===== playback ===== */
function loadSdk() {
  if (M.player) return;
  const w = window as any;
  w.onSpotifyWebPlaybackSDKReady = () => {
    M.player = new w.Spotify.Player({
      name: 'Songstar',
      volume: NORMAL_VOLUME,
      getOAuthToken: (cb: (t: string) => void) =>
        accessToken().then(cb, (e: Error) => {
          status.error = e.message;
          emit();
        }),
    });
    listen();
    M.player.connect();
  };
  if (M.sdk) return;
  M.sdk = true;
  const script = document.createElement('script');
  script.src = 'https://sdk.scdn.co/spotify-player.js';
  document.head.append(script);
}

function listen() {
  const player = M.player;
  const on = (ev: string, f: (e: any) => void) => {
    player.addListener(ev, f);
    running?.addEventListener('abort', () => player.removeListener(ev, f));
  };
  on('ready', (e: { device_id: string }) => {
    M.deviceId = e.device_id;
    status.ready = true;
    emit();
  });
  on('not_ready', () => {
    log('not_ready');
    status.ready = false;
    emit();
  });
  on('player_state_changed', (s) => {
    log('state', s && { paused: s.paused, loading: s.loading, position: s.position });
    readState(s);
  });
  on('autoplay_failed', () => {
    log('autoplay_failed');
    if (M.session) fail('Der Browser hat den Ton blockiert. Tippe auf Play.');
  });
  for (const ev of ['initialization_error', 'authentication_error', 'account_error', 'playback_error'])
    on(ev, (e: { message: string }) => {
      log(ev, e.message);
      status.error = ev === 'account_error' ? 'Zum Abspielen braucht das Konto Spotify Premium.' : e.message;
      emit();
    });
  clearInterval(watching);
  watching = setInterval(() => void watch(), 1000);
  running?.addEventListener('abort', () => clearInterval(watching));
}

/** Called by every version; after an update it listens to the player that is already there, or still loading. */
function start(signal: AbortSignal) {
  running = signal;
  if (M.player) listen();
  else if (M.sdk) loadSdk();
}

const time = () => (M.state ? M.state.position + (M.state.paused ? 0 : (Date.now() - M.state.at) / 1000) : 0);

const log = (...info: unknown[]) => console.info('[spotify]', ...info);

function readState(s: any) {
  M.state = s && { paused: s.paused, position: s.position / 1000, duration: s.duration / 1000, at: Date.now() };
  audioSignal.emit();
}

/* ===== watching over a song =====
   Spotify's player sometimes goes quiet a few seconds into a song, paused or stuck, without reporting an error. */
interface Session {
  uri: string;
  since: number;
  /** Last position the player really reached, in ms, and when it got there. */
  position: number;
  moved: number;
  tries: number;
}

const STUCK_MS = 3000;
/* a restart would only throw away what a slow connection has loaded so far */
const LOADING_MS = 8000;
/* later than this, a pause more likely comes from a headset button or another device */
const EARLY_MS = 20_000;
const MAX_TRIES = 3;

function begin(uri: string, position: number) {
  const now = Date.now();
  M.session = { uri, since: now, position, moved: now, tries: 0 };
}

function fail(message: string) {
  M.session = null;
  S.aerr = true;
  S.perr = message;
  audioSignal.emit();
}

async function watch() {
  const mine = M.session;
  if (!mine) return;
  const s = await M.player?.getCurrentState();
  if (M.session !== mine) return;
  const now = Date.now();
  /* the real position, so the progress bar does not run on without sound */
  readState(s ?? null);
  if (s && !s.paused && s.position !== mine.position) {
    mine.position = s.position;
    mine.moved = now;
    return;
  }
  if (!s || s.paused) {
    const ended = s && s.position === 0 && mine.position > s.duration - 5000;
    if (ended || now - mine.since > EARLY_MS) {
      M.session = null;
      return;
    }
  }
  if (now - mine.moved < (s?.loading ? LOADING_MS : STUCK_MS)) return;
  if (mine.tries === MAX_TRIES) {
    log('gave up');
    pause();
    fail('Spotify spielt den Song nicht weiter. Tippe auf Play oder überspring ihn.');
    return;
  }
  mine.tries++;
  mine.moved = now;
  log('stopped by itself, try', mine.tries, s && { paused: s.paused, loading: s.loading, position: s.position });
  try {
    if (s?.paused && mine.tries === 1) await M.player.resume();
    else await startTrack(mine.uri, mine.position);
  } catch (e) {
    log('restart failed', (e as Error).message);
  }
}

function pause() {
  M.playRequest++;
  M.session = null;
  if (M.player) M.pausing = Promise.race([M.player.pause(), new Promise((done) => setTimeout(done, 1000))]).catch(() => {});
}

/** Returns false if the game has moved on in the meantime. */
async function startTrack(uri: string, position: number) {
  const mine = ++M.playRequest;
  const wanted = () => mine === M.playRequest;
  /* a pause still on its way would stop the new song */
  await M.pausing;
  if (!wanted()) return false;
  await api(`/me/player/play?device_id=${encodeURIComponent(M.deviceId)}`, {
    method: 'PUT',
    body: JSON.stringify({ uris: [uri], position_ms: position }),
  }, wanted);
  return wanted();
}

/** The SDK does not always answer, and the next change must not wait for that forever. */
const answer = <T>(work: Promise<T>) => Promise.race([work, new Promise<undefined>((done) => setTimeout(done, 1000))]);

/* One change after the other, so the lowered volume is never taken for the normal one. */
function setLevel(next: number) {
  if (next === M.level) return;
  const before = M.level;
  M.level = next;
  M.volumeChange = M.volumeChange
    .then(async () => {
      if (!M.player) return;
      if (before === 1) M.fullVolume = (await answer<number>(M.player.getVolume())) ?? M.fullVolume;
      await answer(M.player.setVolume(M.fullVolume * next));
    })
    .catch(() => {});
}

const engine: Engine = {
  setLevel,
  ready: () => status.connected && status.ready,
  async resolve(song) {
    if (spotifyUri(song)) return;
    const q = `track:${searchTitle(song.t)} artist:${searchArtist(song.a)}`;
    const body = await api('/search?type=track&limit=10&q=' + encodeURIComponent(q));
    const hit = pickMatch(song, body.tracks.items as any[], (t) => ({ t: t.name, artists: t.artists.map((a: any) => a.name).join(', ') }));
    if (!hit) throw new Error('Spotify findet diesen Song nicht.');
    song.sp = hit.uri;
    song.dur = Math.round(hit.duration_ms / 1000);
  },
  async play(song, start) {
    M.state = null;
    activate();
    const uri = spotifyUri(song)!;
    const position = Math.round(start * 1000);
    if (await startTrack(uri, position)) {
      M.current = uri;
      begin(uri, position);
    }
  },
  toggle() {
    if (M.state && !M.state.paused) return pause();
    if (M.current) begin(M.current, Math.round(time() * 1000));
    void M.player?.resume();
  },
  pause,
  seek: (t) => void M.player?.seek(Math.round(t * 1000)),
  time,
  duration: () => M.state?.duration ?? NaN,
  playing: () => !!M.state && !M.state.paused,
};

/** Spotify URI of a song, also for CSV imports with a direct track link. */
export function spotifyUri(s: Song) {
  if (s.sp) return s.sp;
  const id = s.u?.match(/open\.spotify\.com\/track\/([A-Za-z0-9]{22})/)?.[1];
  return id ? 'spotify:track:' + id : null;
}

/** Browsers only let audio start after a click, so the game calls this from one. */
export const activate = () => void M.player?.activateElement?.();

async function init(id: string | null) {
  if (!id) return;
  M.clientId = id;
  status.available = true;
  M.token = load();
  status.connected = !!M.token;
  const back = location.pathname === '/callback';
  const query = new URLSearchParams(location.search);
  if (back) history.replaceState(null, '', '/');
  await guard(async () => {
    const code = query.get('code');
    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    if (back && code && verifier) {
      await requestToken({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: verifier });
      sessionStorage.removeItem(VERIFIER_KEY);
      /* ask the browser not to evict the sign-in when storage runs low */
      void navigator.storage?.persist?.().catch(() => {});
      S.play = 'game';
    } else if (back && query.get('error')) throw new Error('Anmeldung bei Spotify abgebrochen.');
    if (!M.token) return;
    loadSdk();
    await fetchPlaylists();
  });
}

function logout() {
  clearInterval(watching);
  M.session = null;
  M.player?.disconnect();
  M.player = null;
  status.ready = false;
  status.playlists = [];
  store(null);
  emit();
}

export const spotify = { status, engine, start, init, login, logout, loadPlaylist };
