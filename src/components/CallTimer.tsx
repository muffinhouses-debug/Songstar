/* The time the others have to call HITSTER! after a gap was logged in. It only shows the time; the reveal is
   triggered in game/actions.ts. */
import { useEffect, useState } from 'preact/hooks';
import { CALL_MS } from '../game/rules';
import { S } from '../store';

export function CallTimer() {
  const [, tick] = useState(0);
  const until = S.callUntil;
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, [until]);
  const left = Math.max(0, until - Date.now());
  const caller = S.placing !== null ? S.players[S.chal[S.placing].pi] : null;
  return (
    <div class="flex min-h-12 flex-1 items-center gap-3 not-wide:min-h-11" role="timer">
      <span class="w-[2ch] flex-none text-center font-display text-[40px] leading-none tabular-nums not-wide:text-[28px]" aria-hidden={!until}>{until ? Math.ceil(left / 1000) : 'II'}</span>
      <div class="grid flex-1 gap-1.5 not-wide:gap-1">
        <span class="truncate text-sm leading-tight font-bold not-wide:text-xs">{caller ? `Zeit angehalten, ${caller.name} wählt eine Lücke` : 'Eingeloggt! Wer ruft Hitster!?'}</span>
        <div class="h-3 overflow-hidden rounded-full bg-black/30 not-wide:h-2">
          <div key={until} class={`size-full origin-left rounded-full transition-transform duration-100 ease-linear ${left < 3000 ? 'bg-pink' : 'bg-lime'}`} style={{ transform: `scaleX(${left / CALL_MS})` }} />
        </div>
      </div>
    </div>
  );
}
