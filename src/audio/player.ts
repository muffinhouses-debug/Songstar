/* One interface for everything that can play the hidden card: local files, Spotify, Apple Music. */
import { apple } from '../services/apple';
import { spotify, spotifyUri } from '../services/spotify';
import { S } from '../store';
import type { Fx, Song } from '../types';
import { au, curFx, FILES } from './local';
import * as local from './local';
import { musicLevel } from './level';
import { startPosition } from './position';
import { audioSignal } from './signal';

export type Source = 'file' | 'spotify' | 'apple';

/** What the game needs from a streaming service. */
export interface Engine {
  ready(): boolean;
  /** Looks up a song that has no id for this service yet; throws if there is none. */
  resolve(song: Song): Promise<void>;
  play(song: Song, start: number): Promise<void>;
  toggle(): void;
  pause(): void;
  seek(seconds: number): void;
  time(): number;
  duration(): number;
  playing(): boolean;
  /** Volume as a share of the normal one. */
  setLevel(level: number): void;
}

const engines: Record<'spotify' | 'apple', Engine> = { spotify: spotify.engine, apple: apple.engine };

/** How this song plays inside the game, or null if it only opens elsewhere. */
export function sourceOf(s: Song): Source | null {
  if (s.f) return 'file';
  if (S.play !== 'game') return null;
  if (s.am && engines.apple.ready()) return 'apple';
  if (spotifyUri(s) && engines.spotify.ready()) return 'spotify';
  /* built-in decks and CSV imports have no id: search for them */
  if (engines.spotify.ready()) return 'spotify';
  if (engines.apple.ready()) return 'apple';
  return null;
}

let streamId: number | null = null;
let stream: Engine | null = null;

const card = () => (S.mystery === null ? undefined : S.pool[S.mystery]);

export const isCurrent = () => local.hasCard() || (!!stream && streamId === S.mystery);
export const isPlaying = () => (local.hasCard() ? !au.paused : isCurrent() && !!stream?.playing());
export const position = () => (local.hasCard() ? au.currentTime : isCurrent() ? stream!.time() : 0);
export const duration = () => (local.hasCard() ? au.duration : isCurrent() ? stream!.duration() : NaN);

export async function playId(id: number, fx?: Fx) {
  const s = S.pool[id];
  const source = s && sourceOf(s);
  S.perr = '';
  if (source === 'file' || !source) {
    stream?.pause();
    stream = null;
    if (source) await local.playId(id, fx);
    return;
  }
  local.reset();
  stream?.pause();
  stream = engines[source];
  streamId = id;
  S.aerr = false;
  try {
    const engine = stream;
    await engine.resolve(s);
    if (streamId !== id || stream !== engine) return;
    await engine.play(s, startPosition(s.dur || 0));
  } catch (e) {
    if (streamId !== id) return;
    S.aerr = true;
    S.perr = (e as Error).message;
  }
  audioSignal.emit();
}

export function togglePlay() {
  if (local.hasCard()) local.toggle();
  else if (stream && streamId === S.mystery && !S.aerr) stream.toggle();
  else if (!S.prep && S.mystery !== null) playId(S.mystery);
}

export function seek(t: number) {
  if (!isCurrent()) return;
  if (local.hasCard()) au.currentTime = t;
  else stream!.seek(t);
}

export function stopAudio() {
  local.pause();
  stream?.pause();
}

/** Sets the music volume that fits the current screen. */
export function syncLevel() {
  const level = musicLevel(S);
  local.setLevel(level);
  for (const engine of Object.values(engines)) engine.setLevel(level);
}

/** Forget the loaded track, for a new game. */
export function resetAudio() {
  local.reset();
  stream?.pause();
  stream = null;
  streamId = null;
}

/** Starts the hidden card if the game can play it itself. */
export function playMystery() {
  const s = card();
  if (s && sourceOf(s)) playId(S.mystery!);
  else {
    S.aerr = false;
    stopAudio();
  }
}

export { curFx, FILES };

/* streaming SDKs report no progress of their own */
setInterval(() => {
  if (stream?.playing()) audioSignal.emit();
}, 500);
