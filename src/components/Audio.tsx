import { useEffect, useRef } from 'preact/hooks';
import { duration, isCurrent, isPlaying, playId, position, seek, togglePlay } from '../audio/player';
import { audioSignal } from '../audio/signal';
import { play } from '../game/actions';
import { mmss } from '../lib/util';
import { S } from '../store';
import { PadHint } from './PadIcon';
import { Button, PauseIcon, PlayIcon } from './ui';

/** Play button, seek bar and error message for a song played inside the game. */
export function Player() {
  audioSignal.useSubscribe();
  const bar = useRef<HTMLInputElement>(null);
  const mine = isCurrent();
  const on = isPlaying();
  useEffect(() => {
    const el = bar.current;
    if (!el || document.activeElement === el) return;
    el.max = String(mine && isFinite(duration()) ? duration() : 1);
    el.value = String(mine ? position() : 0);
  });
  return (
    <div class="relative grid w-full flex-none gap-2">
      <div class="flex w-full items-center gap-3">
      <button class="flex size-16 flex-none items-center justify-center rounded-full border-0 bg-lime text-dark shadow-[0_5px_0_rgba(0,0,0,.25)] active:translate-y-1 active:shadow-[0_1px_0_rgba(0,0,0,.25)] not-wide:size-12 [&_svg]:size-1/2" id="pp" aria-label={on ? 'Pause' : 'Abspielen'} onClick={togglePlay}>
        {on ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div class="flex flex-1 items-center gap-2.5 text-sm font-semibold tabular-nums">
        <span id="tm">{S.prep ? 'lädt …' : mine ? mmss(position()) : '0:00'}</span>
        <input ref={bar} class="h-7 flex-1 accent-lime" type="range" id="pos" min="0" step="0.1" aria-label="Position im Song" onInput={(e) => seek(+e.currentTarget.value)} />
        <span id="du">{mine ? mmss(duration()) : '–:––'}</span>
      </div>
      </div>
      {S.aerr && (
        /* on the wide play screen the scores are right above, so it opens downwards there */
        <div class={`absolute inset-x-0 bottom-full z-2 mb-2 rounded-[14px] bg-white px-3 py-2 text-center text-sm leading-tight shadow-[0_4px_0_rgba(0,0,0,.28)] not-wide:text-xs font-semibold text-dark ${S.phase === 'play' ? 'wide:top-full wide:bottom-auto wide:mt-2 wide:mb-0' : ''}`}>
          {S.perr || 'Diese Datei kann der Browser nicht abspielen.'}{' '}
          <Button size="sm" onClick={() => play(S.phase === 'draw' ? 'draw' : 'skipfree')}>Song überspringen<PadHint press="accept" label="Song überspringen" by="master" /></Button>
        </div>
      )}
    </div>
  );
}

/** Controls after the reveal: pause, and hear the original if an effect was on. */
export function AfterControls({ fx }: { fx: string }) {
  audioSignal.useSubscribe();
  return (
    <>
      <Button variant="ghost" size="sm" id="pp2" onClick={togglePlay}>{isPlaying() ? 'Musik pausieren' : 'Weiter hören'}</Button>
      {fx !== 'normal' && <Button variant="ghost" size="sm" onClick={() => playId(S.mystery!, 'normal')}>Original anhören<PadHint press="up" label="Original anhören" by={S.phase === 'draw' ? 'master' : 'next'} /></Button>}
    </>
  );
}
