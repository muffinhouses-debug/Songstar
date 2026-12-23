import { useEffect, useRef } from 'preact/hooks';
import { duration, isCurrent, isPlaying, playId, position, seek, togglePlay } from '../audio/player';
import { audioSignal } from '../audio/signal';
import { play } from '../game/actions';
import { mmss } from '../lib/util';
import { S } from '../store';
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
    <div class="relative grid w-full justify-items-center gap-2.5">
      <button class="flex size-[76px] items-center justify-center rounded-full border-0 bg-lime text-dark shadow-[0_6px_0_rgba(0,0,0,.2)] [&_svg]:size-[34px]" id="pp" aria-label={on ? 'Pause' : 'Abspielen'} onClick={togglePlay}>
        {on ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div class="flex w-full max-w-[340px] items-center gap-2.5 text-sm font-semibold tabular-nums">
        <span id="tm">{S.prep ? 'lädt …' : mine ? mmss(position()) : '0:00'}</span>
        <input ref={bar} class="h-7 flex-1 accent-lime" type="range" id="pos" min="0" step="0.1" aria-label="Position im Song" onInput={(e) => seek(+e.currentTarget.value)} />
        <span id="du">{mine ? mmss(duration()) : '–:––'}</span>
      </div>
      {S.aerr && (
        <div class="rounded-[14px] bg-white px-3.5 py-2.5 text-center font-semibold text-dark">
          {S.perr || 'Diese Datei kann der Browser nicht abspielen.'}{' '}
          <Button size="sm" onClick={() => play(S.phase === 'draw' ? 'draw' : 'skipfree')}>Song überspringen</Button>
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
      {fx !== 'normal' && <Button variant="ghost" size="sm" onClick={() => playId(S.mystery!, 'normal')}>Original anhören</Button>}
    </>
  );
}
