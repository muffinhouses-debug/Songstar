/* Local audio: files stay in memory, playback in a hidden <audio>, no title shown anywhere. */
import { S } from '../store';
import type { Fx } from '../types';
import { currentCtx, ensureCtx } from './context';
import { startPosition } from './position';
import { audioSignal } from './signal';

export const FILES = new Map<string, File>();
export const au = new Audio();
au.preload = 'auto';

let auId: number | null = null;
let auKey: string | null = null;
let auUrl: string | null = null;
let pendStart = false;
let loadTok = 0;
let analyser: AnalyserNode | null = null;
let volume: GainNode | null = null;
let level = 1;
let buf: Uint8Array<ArrayBuffer> | null = null;

/** True when the loaded file belongs to the card that is hidden right now. */
export const hasCard = () => auId !== null && auId === S.mystery && !!auKey;

export function curFx(): Fx {
  if (S.cardFxFor !== S.mystery) {
    S.cardFxFor = S.mystery;
    S.cardFx = S.fx === 'mix' ? (['rev', 'up', 'down'] as const)[Math.floor(Math.random() * 3)] : S.fx || 'normal';
  }
  return S.cardFx!;
}

function setRate(fx: Fx) {
  const r = fx === 'up' ? 1.45 : fx === 'down' ? 0.72 : 1;
  au.preservesPitch = r === 1;
  au.defaultPlaybackRate = r;
  au.playbackRate = r;
}

/** Decodes the whole file and returns it backwards as a mono WAV. */
async function reversedUrl(f: File) {
  const c = ensureCtx();
  if (!c) throw new Error('no audio');
  const audio = await c.decodeAudioData(await f.arrayBuffer());
  const n = audio.length;
  const ch = audio.numberOfChannels;
  const cs: Float32Array[] = [];
  for (let i = 0; i < ch; i++) cs.push(audio.getChannelData(i));
  const ab = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(ab);
  const pcm = new Int16Array(ab, 44, n);
  const sr = audio.sampleRate;
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < ch; k++) v += cs[k][n - 1 - i];
    v /= ch;
    v = v > 1 ? 1 : v < -1 ? -1 : v;
    pcm[i] = v < 0 ? v * 32768 : v * 32767;
  }
  return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
}

function ensureGraph() {
  const c = ensureCtx();
  if (!c || analyser) return;
  try {
    const src = c.createMediaElementSource(au);
    const an = c.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.5;
    src.connect(an);
    /* after the analyser, so the dancer keeps the beat when the music is low */
    volume = c.createGain();
    volume.gain.value = level;
    an.connect(volume);
    volume.connect(c.destination);
    analyser = an;
    buf = new Uint8Array(an.frequencyBinCount);
  } catch {
    analyser = null;
  }
}

/** Volume as a share of the normal one: fades down, but is back at once for the next song. */
export function setLevel(next: number) {
  if (next === level) return;
  level = next;
  if (volume) volume.gain.setTargetAtTime(next, volume.context.currentTime, next < 1 ? 0.15 : 0.02);
}

/** Low-frequency energy of what is playing, or null if it cannot be measured. */
export function bassLevel(): number | null {
  if (!analyser || !buf || currentCtx()?.state !== 'running') return null;
  analyser.getByteFrequencyData(buf);
  let e = 0;
  for (let i = 1; i < 6; i++) e += buf[i];
  return e / 5;
}

const resume = () => {
  au.play().catch(() => audioSignal.emit());
};

export async function playId(id: number, fxIn?: Fx) {
  const s = S.pool[id];
  const f = s?.f ? FILES.get(s.f) : undefined;
  if (!f) {
    S.aerr = true;
    audioSignal.emit();
    return;
  }
  const fx = fxIn || curFx();
  const key = id + '|' + (fx === 'rev' ? 'rev' : 'n');
  ensureGraph();
  if ('mediaSession' in navigator)
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Verdeckter Song', artist: 'Hitster' });
  if (auKey !== key) {
    au.pause();
    const tok = ++loadTok;
    auId = id;
    auKey = null;
    S.aerr = false;
    let u: string | null = null;
    if (fx === 'rev') {
      S.prep = true;
      audioSignal.emit();
      try {
        u = await reversedUrl(f);
      } catch {
        u = null;
      }
      S.prep = false;
      if (tok !== loadTok) {
        if (u) URL.revokeObjectURL(u);
        return;
      }
      if (!u) {
        S.aerr = true;
        audioSignal.emit();
        return;
      }
    } else u = URL.createObjectURL(f);
    const old = auUrl;
    auUrl = u;
    au.src = u;
    if (old) URL.revokeObjectURL(old);
    auKey = key;
    pendStart = true;
  }
  setRate(fx);
  resume();
  audioSignal.emit();
}

export function toggle() {
  if (au.paused) {
    ensureCtx();
    resume();
  } else au.pause();
}

export const pause = () => au.pause();

/** Forget the loaded track, for a new game. */
export function reset() {
  au.pause();
  auId = null;
  auKey = null;
  loadTok++;
}

au.addEventListener('loadedmetadata', () => {
  if (!pendStart) return;
  pendStart = false;
  const t = startPosition(au.duration || 0);
  if (t) au.currentTime = t;
  audioSignal.emit();
});
au.addEventListener('error', () => {
  if (au.error && au.src === auUrl) {
    S.aerr = true;
    audioSignal.emit();
  }
});
for (const ev of ['play', 'pause', 'timeupdate', 'ended', 'durationchange']) au.addEventListener(ev, audioSignal.emit);
