/* The spinning record player of the play screen. A turntable GIF can replace the drawing later. */
import { curFx, duration, isPlaying, position, sourceOf } from '../audio/player';
import { audioSignal } from '../audio/signal';
import { FX_LABEL } from '../lib/util';
import { S } from '../store';
import { FitSquare } from './GameStage';

const GROOVES = [128, 116, 104, 92, 80, 68];

/* Arm rotation in degrees: needle on the outermost groove, and just outside the label. */
const ARM_START = 5;
const ARM_END = 24;

/** Share of the song that has played, 0 to 1; 0 while the length is unknown. */
function progress() {
  const share = position() / duration();
  return isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
}

export function Turntable() {
  audioSignal.useSubscribe();
  const s = S.pool[S.mystery!];
  /* streamed elsewhere (QR code, link): the record turns anyway while the song is on */
  const on = sourceOf(s) ? isPlaying() : S.phase === 'play';
  const fx = s.f ? curFx() : 'normal';
  const arm = ARM_START + (ARM_END - ARM_START) * progress();
  return (
    <FitSquare>
      <svg class={`block size-full overflow-visible ${on ? 'tt-on' : ''}`} viewBox="0 0 400 400" role="img" aria-label={on ? 'Plattenspieler, der Song läuft' : 'Plattenspieler, angehalten'}>
        <rect x="8" y="24" width="384" height="352" rx="28" fill="#1b2033" />
        <rect x="8" y="24" width="384" height="352" rx="28" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="3" />
        <rect x="22" y="340" width="356" height="22" rx="11" fill="#141826" />
        <circle cx="178" cy="196" r="158" fill="#0b0d14" />
        <circle cx="178" cy="196" r="150" fill="#2a2f42" />
        <g class="tt-disc">
          <circle cx="178" cy="196" r="142" fill="#10121a" />
          {GROOVES.map((r) => <circle key={r} cx="178" cy="196" r={r} fill="none" stroke="#2c3042" stroke-width="1.4" />)}
          <path d="M92 120 A118 118 0 0 1 150 84" stroke="rgba(255,255,255,.3)" stroke-width="7" fill="none" stroke-linecap="round" />
          <circle cx="178" cy="196" r="46" fill="var(--color-lime)" />
          <text x="178" y="214" text-anchor="middle" font-family="Archivo Black,Arial Black,sans-serif" font-size="52" fill="#10121a">?</text>
          <circle cx="178" cy="196" r="5" fill="#10121a" />
        </g>
        <circle cx="352" cy="74" r="26" fill="#2a2f42" stroke="rgba(255,255,255,.18)" stroke-width="3" />
        <g class="tt-arm" style={{ '--arm': `${arm.toFixed(2)}deg` }}>
          <path d="M352 74 L352 220 L300 286" fill="none" stroke="#cfd5dd" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="283" y="278" width="34" height="22" rx="5" transform="rotate(-38 300 289)" fill="#cfd5dd" stroke="#10121a" stroke-width="3" />
          <circle cx="352" cy="74" r="12" fill="#cfd5dd" />
        </g>
        <circle cx="356" cy="330" r="9" fill={on ? 'var(--color-lime)' : '#3a4058'} />
      </svg>
      {fx !== 'normal' && <span class="absolute top-3 left-3 rounded-full bg-dark px-2.5 py-1 text-[13px] font-bold text-lime">{FX_LABEL[fx]}</span>}
      <span class="absolute right-3 bottom-[11%] rounded-full not-wide:hidden bg-white/12 px-2.5 py-0.5 text-xs font-bold">Noch {S.deck.length}</span>
    </FitSquare>
  );
}
