/* Spotify: login with PKCE, playlists over the Web API, playback with the Web Playback SDK.
   Tokens stay in this browser. */
import type { Engine } from '../audio/player';
import { audioSignal } from '../audio/signal';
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

let clientId = '';
let token: Token | null = null;
let player: any = null;
let deviceId = '';
let state: { paused: boolean; position: number; duration: number; at: number } | null = null;

export const status = { available: false, connected: false, ready: false, busy: false, error: '', playlists: [] as Playlist[] };

const redirectUri = () => location.origin + '/callback';

function store(t: Token | null) {
  token = t;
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
      new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge }),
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
    const request = () => fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: clientId, ...params }) });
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
    token = load();
    status.connected = !!token;
    if (!token || Date.now() <= token.until) return;
    try {
      await requestToken({ grant_type: 'refresh_token', refresh_token: token.refresh });
    } catch (e) {
      /* any other failure is temporary and must not sign the user out */
      if (e instanceof SignInExpired) store(null);
      throw e;
    }
  });

let refreshing: Promise<void> | null = null;

export async function accessToken() {
  if (token && Date.now() > token.until) {
    refreshing ||= refresh().finally(() => {
      refreshing = null;
      emit();
    });
    await refreshing;
  }
  if (!token) throw new Error('Nicht bei Spotify angemeldet.');
  return token.access;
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
  if (player) return;
  const w = window as any;
  w.onSpotifyWebPlaybackSDKReady = () => {
    player = new w.Spotify.Player({
      name: 'Songstar',
      volume: 0.8,
      getOAuthToken: (cb: (t: string) => void) =>
        accessToken().then(cb, (e: Error) => {
          status.error = e.message;
          emit();
        }),
    });
    player.addListener('ready', (e: { device_id: string }) => {
      deviceId = e.device_id;
      status.ready = true;
      emit();
    });
    player.addListener('not_ready', () => {
      status.ready = false;
      emit();
    });
    player.addListener('player_state_changed', (s: any) => {
      state = s && { paused: s.paused, position: s.position / 1000, duration: s.duration / 1000, at: Date.now() };
      audioSignal.emit();
    });
    for (const ev of ['initialization_error', 'authentication_error', 'account_error', 'playback_error'])
      player.addListener(ev, (e: { message: string }) => {
        status.error = ev === 'account_error' ? 'Zum Abspielen braucht das Konto Spotify Premium.' : e.message;
        emit();
      });
    player.connect();
  };
  const script = document.createElement('script');
  script.src = 'https://sdk.scdn.co/spotify-player.js';
  document.head.append(script);
}

const time = () => (state ? state.position + (state.paused ? 0 : (Date.now() - state.at) / 1000) : 0);

/* Counts up with every play and pause, so a retry never starts a song the game has moved on from. */
let playRequest = 0;

const engine: Engine = {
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
    state = null;
    const mine = ++playRequest;
    await api(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
      method: 'PUT',
      body: JSON.stringify({ uris: [spotifyUri(song)], position_ms: Math.round(start * 1000) }),
    }, () => mine === playRequest);
  },
  toggle: () => void player?.togglePlay(),
  pause() {
    playRequest++;
    void player?.pause();
  },
  seek: (t) => void player?.seek(Math.round(t * 1000)),
  time,
  duration: () => state?.duration ?? NaN,
  playing: () => !!state && !state.paused,
};

/** Spotify URI of a song, also for CSV imports with a direct track link. */
export function spotifyUri(s: Song) {
  if (s.sp) return s.sp;
  const id = s.u?.match(/open\.spotify\.com\/track\/([A-Za-z0-9]{22})/)?.[1];
  return id ? 'spotify:track:' + id : null;
}

/** Browsers only let audio start after a click, so the game calls this from one. */
export const activate = () => void player?.activateElement?.();

async function init(id: string | null) {
  if (!id) return;
  clientId = id;
  status.available = true;
  token = load();
  status.connected = !!token;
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
    if (!token) return;
    loadSdk();
    await fetchPlaylists();
  });
}

function logout() {
  player?.disconnect();
  player = null;
  status.ready = false;
  status.playlists = [];
  store(null);
  emit();
}

export const spotify = { status, engine, init, login, logout, loadPlaylist };
