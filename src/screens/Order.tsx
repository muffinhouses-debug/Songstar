/* Draws lots before the first song: the players trade places, slower and slower, until the turn order stands. */
import { useEffect, useState } from 'preact/hooks';
import { sfx } from '../audio/sfx';
import { Figure } from '../characters/Figure';
import { HudButtons } from '../components/GameStage';
import { PadHint } from '../components/PadIcon';
import { Button, PlayIcon } from '../components/ui';
import { play } from '../game/actions';
import { turnOrder } from '../game/rules';
import { PLAYER_COLORS, shuffle } from '../lib/util';
import { S } from '../store';

const MIXES = 8;
/** How long the result stays before the first song starts by itself. */
const SHOW_MS = 3500;
const stepMs = (k: number) => 200 + k * 35;

/** Line-ups on the way to the drawn order, each different from the one after it. */
function lineups(order: number[]) {
  const list = [order];
  while (list.length < MIXES) {
    let mixed: number[];
    do mixed = shuffle(order.slice());
    while (mixed.every((p, i) => p === list[0][i]));
    list.unshift(mixed);
  }
  return list;
}

export function Order() {
  const [steps] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? [turnOrder(S)] : [S.players.map((_, i) => i), ...lineups(turnOrder(S))]);
  const [k, setK] = useState(0);
  const done = k === steps.length - 1;
  useEffect(() => {
    if (k) sfx('tick');
    if (!done) {
      const t = setTimeout(() => setK(k + 1), k ? stepMs(k) : 600);
      return () => clearTimeout(t);
    }
    const land = setTimeout(() => sfx('ok'), stepMs(k));
    const go = setTimeout(() => play('begin'), SHOW_MS);
    return () => {
      clearTimeout(land);
      clearTimeout(go);
    };
  }, [k]);

  const n = S.players.length;
  const tallCols = n > 4 ? 3 : n > 3 ? 2 : n;
  const first = S.players[turnOrder(S)[0]];
  return (
    <>
      <div class="select-bg absolute inset-0 animate-none!" aria-hidden="true" />
      <header class="relative flex flex-none items-center justify-end"><HudButtons /></header>
      <section class="relative flex min-h-0 flex-1 flex-col items-center gap-5 not-wide:gap-2">
        <h1 class="max-w-full flex-none truncate pb-1 text-[56px] not-wide:text-3xl" aria-live="polite">
          {done ? <span key="done" class="pop inline-block">{first.name} fängt an!</span> : 'Wer fängt an?'}
        </h1>
        <div
          class="relative min-h-0 w-full flex-1 [--cols:var(--n)] [--rows:1] tall:[--cols:var(--tall-cols)] tall:[--rows:var(--tall-rows)]"
          style={{ '--n': n, '--tall-cols': tallCols, '--tall-rows': Math.ceil(n / tallCols), maxWidth: n * 220 + 'px' }}
        >
          {S.players.map((p, i) => {
            const at = steps[k].indexOf(i);
            const lead = done && at === 0;
            return (
              <div
                key={i}
                class="order-card absolute top-0 left-0 flex h-[calc(100%/var(--rows))] w-[calc(100%/var(--cols))] flex-col p-2 not-wide:p-1"
                style={{
                  '--pc': PLAYER_COLORS[i], '--x': at * 100 + '%', '--y': '0%',
                  '--tall-x': (at % tallCols) * 100 + '%', '--tall-y': Math.floor(at / tallCols) * 100 + '%',
                  transitionDuration: stepMs(k) + 'ms',
                }}
              >
                <div class={`pcol flex min-h-0 flex-1 flex-col ${lead ? 'is-active' : ''}`}>
                  <div class="pfig relative grid min-h-0 flex-1 [container-type:size] place-items-end justify-items-center overflow-hidden rounded-t-[18px]">
                    {done && <span class="pop absolute top-2 left-3 z-2 font-display text-5xl leading-none text-(--pc) [text-shadow:0_3px_0_rgba(0,0,0,.4)] not-wide:top-1 not-wide:left-2 not-wide:text-3xl">{at + 1}</span>}
                    <span class="relative h-[min(134cqw,104cqh)] w-[min(122cqw,95cqh)] max-w-none translate-y-[4%]"><Figure id={p.char} mode={lead ? 'cheer' : done ? 'idle' : 'dance'} solo={i} /></span>
                  </div>
                  <div class="banner relative z-2 -mt-3 flex-none -skew-x-8 truncate bg-(--pc) px-3 py-2 text-center font-display text-xl leading-tight text-dark not-wide:px-1 not-wide:py-1 not-wide:text-sm">{p.name}</div>
                </div>
              </div>
            );
          })}
        </div>
        {/* keeps its room while hidden, so nothing jumps when the order stands */}
        <Button size="lg" class={`flex-none not-wide:min-h-11! ${done ? '' : 'invisible'}`} onClick={() => play('begin')}>
          <PlayIcon />Los geht's!<PadHint press="accept" label="starten" by="master" />
        </Button>
      </section>
    </>
  );
}
