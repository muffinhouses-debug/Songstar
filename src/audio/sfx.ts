/* Synthesised effect sounds, matched to the reveal transitions. */
import { S } from '../store';
import { ensureCtx } from './context';

let noiseBuf: AudioBuffer | null = null;

/** `player` gives each player their own pitch, for sounds that say who it was. */
export function sfx(name: string, player = 0) {
  if (!S.sfx) return;
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime + 0.03;
  const out = c.createGain();
  out.gain.value = 0.55;
  out.connect(c.destination);
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const tone = (f: number, st: number, d: number, type: OscillatorType = 'sine', v = 0.3, f2?: number) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, st);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, st + d);
    g.gain.setValueAtTime(0, st);
    g.gain.linearRampToValueAtTime(v, st + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, st + d);
    o.connect(g);
    g.connect(out);
    o.start(st);
    o.stop(st + d + 0.05);
  };
  const noise = (st: number, d: number, f1: number, f2: number, v = 0.5, q = 1.2) => {
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    const bf = c.createBiquadFilter();
    bf.type = 'bandpass';
    bf.Q.value = q;
    bf.frequency.setValueAtTime(f1, st);
    bf.frequency.exponentialRampToValueAtTime(f2, st + d);
    const g = c.createGain();
    g.gain.setValueAtTime(0, st);
    g.gain.linearRampToValueAtTime(v, st + d * 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, st + d);
    n.connect(bf);
    bf.connect(g);
    g.connect(out);
    n.start(st);
    n.stop(st + d + 0.05);
  };
  switch (name) {
    case 'fade': [1047, 1319, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.6, 'sine', 0.22)); break;
    case 'push': noise(t, 0.5, 300, 3000, 0.7); break;
    case 'wipe': noise(t, 0.55, 3200, 300, 0.7); break;
    case 'split': noise(t, 0.18, 5000, 1500, 0.5, 2); noise(t + 0.12, 0.4, 700, 3200, 0.5); break;
    case 'circle': tone(520, t, 0.45, 'sine', 0.4, 90); break;
    case 'flip': noise(t, 0.05, 2200, 2200, 0.7, 1); noise(t + 0.12, 0.05, 1500, 1500, 0.6, 1); noise(t + 0.05, 0.4, 400, 2500, 0.35); break;
    case 'cube': noise(t, 0.4, 500, 1800, 0.45); tone(110, t + 0.38, 0.35, 'sine', 0.6, 45); break;
    case 'vortex': tone(200, t, 0.75, 'triangle', 0.2, 1400); noise(t, 0.75, 200, 4000, 0.45, 4); break;
    case 'curtains':
      for (let i = 0; i < 12; i++) noise(t + i * 0.045, 0.05, 1800, 1800, 0.35, 0.8);
      [[523, 659, 784], [659, 784, 1047]].forEach((ch, k) => ch.forEach((f) => tone(f, t + 0.6 + k * 0.18, k ? 0.7 : 0.15, 'sawtooth', 0.07)));
      break;
    case 'blinds': for (let i = 0; i < 6; i++) noise(t + i * 0.07, 0.05, 2600, 2600, 0.55, 2); break;
    case 'fanfare':
      [[392, 0, 0.18], [523, 0.18, 0.18], [659, 0.36, 0.18], [784, 0.54, 0.5], [659, 0.95, 0.16], [784, 1.12, 0.9]].forEach(([f, d, l]) => {
        tone(f, t + d, l, 'sawtooth', 0.09);
        tone(f * 2, t + d, l, 'square', 0.025);
      });
      [523, 659, 784].forEach((f) => tone(f, t + 1.12, 1.2, 'triangle', 0.08));
      break;
    case 'hitster': noise(t, 0.3, 250, 3500, 0.6); [392, 494, 587].forEach((f) => { tone(f, t + 0.22, 0.28, 'sawtooth', 0.08); tone(f * 2, t + 0.22, 0.2, 'square', 0.02); }); break;
    case 'tick': noise(t, 0.05, 2800, 2800, 0.45, 3); tone(1200, t, 0.06, 'square', 0.03); break;
    case 'here': [1, 1.5, 2].forEach((k, i) => tone(330 * 2 ** (player / 6) * k, t + i * 0.09, 0.22, 'square', 0.09)); break;
    case 'ok': tone(784, t, 0.15, 'square', 0.08); tone(1047, t + 0.12, 0.35, 'square', 0.08); break;
    case 'no': tone(240, t, 0.28, 'sawtooth', 0.1, 200); tone(190, t + 0.28, 0.5, 'sawtooth', 0.1, 120); break;
  }
}
