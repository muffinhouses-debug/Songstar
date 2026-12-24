/* A player's timeline as record crates with their years. Browsing lands on gaps (to place the song)
   and on crates (to see the song that lies there); controllers and arrow keys do the same. */
import { useEffect, useRef } from 'preact/hooks';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { Player } from '../types';
import { decadeBg } from './Card';
import { centerIn } from './GameStage';

function Crate({ id, i, active }: { id: number; i: number; active: boolean }) {
  const s = S.pool[id];
  return (
    <button
      class={`crate group relative flex h-full max-h-[190px] max-w-[150px] min-w-[58px] flex-[1_1_118px] flex-col [container-type:inline-size] items-center justify-end border-0 bg-transparent p-0 transition-transform ${active ? '-translate-y-2' : 'hover:-translate-y-1'}`}
      id={active ? 'sel' : undefined}
      aria-label={`Kiste ${s.y}${active ? `: ${s.t} von ${s.a}` : ''}`}
      aria-pressed={active}
      onClick={() => play('peek', i)}
    >
      <span class="relative flex h-[36%] w-full items-end justify-center" aria-hidden="true">
        {[-9, 0, 8].map((r, k) => (
          <span key={k} class={`absolute bottom-0 h-[96%] w-1/2 rounded-[4px] border-2 border-dark/70 ${decadeBg(s.y)}`} style={{ transform: `translateX(${(k - 1) * 34}%) rotate(${r}deg)`, zIndex: k }} />
        ))}
      </span>
      <span class={`crate-box relative z-3 grid h-1/2 w-full place-items-center rounded-[10px] border-3 ${active ? 'border-lime' : 'border-dark'}`}>
        <span class="rounded-md bg-white px-[6cqw] py-0.5 font-display text-[clamp(15px,23cqw,30px)] leading-none tracking-[-.03em] text-dark">{s.y}</span>
      </span>
    </button>
  );
}

function Gap({ i, canPlace }: { i: number; canPlace: boolean }) {
  const chosen = S.slot === i;
  const c = S.chal.find((x) => x.slot === i);
  const cursor = S.cursor === i;
  if (chosen || c)
    return (
      <div class="flex h-full w-[84px] flex-none items-end justify-center pb-2 not-wide:w-14" id={chosen && S.cursor === null ? 'sel' : undefined} style={{ '--pc': c ? PLAYER_COLORS[c.pi] : 'var(--color-lime)' }}>
        <div class="drop grid size-[80px] place-items-center rounded-full border-[6px] not-wide:size-[52px] not-wide:border-4 not-wide:text-lg border-(--pc) bg-dark font-display text-2xl text-(--pc) shadow-[0_0_0_4px_rgba(0,0,0,.25)]">
          {c ? `P${c.pi + 1}` : '?'}
        </div>
      </div>
    );
  if (!canPlace) return <span class="w-5 flex-none" aria-hidden="true" />;
  return (
    <button
      class={`group flex h-full max-h-[190px] min-w-[26px] max-w-14 flex-[1_1_36px] items-end justify-center border-0 bg-transparent p-0 ${cursor ? 'text-lime' : 'text-white/55 hover:text-white'}`}
      id={cursor ? 'sel' : undefined}
      aria-label="Hier einordnen"
      onClick={() => play('slot', i)}
    >
      <span class={`grid h-4/5 w-full place-items-center rounded-xl border-2 border-dashed text-2xl font-bold ${cursor ? 'border-lime bg-lime/25' : 'border-current group-hover:bg-white/10'}`}>+</span>
    </button>
  );
}

/** What the browsing cursor is on, in words. */
function where(p: Player) {
  const ids = p.cards;
  if (S.peek != null && ids[S.peek] !== undefined) {
    const s = S.pool[ids[S.peek]];
    return <><b class="font-display text-lg font-normal">{s.y}</b> · „{s.t}“ von {s.a}</>;
  }
  const i = S.placing !== null ? S.cursor : S.slot;
  if (i == null) return 'Wähle mit Stick, Pfeiltasten oder Tippen eine Lücke zwischen den Kisten.';
  const before = ids[i - 1] !== undefined ? S.pool[ids[i - 1]].y : null;
  const after = ids[i] !== undefined ? S.pool[ids[i]].y : null;
  return before && after ? `Zwischen ${before} und ${after}` : before ? `Nach ${before}` : after ? `Vor ${after}` : 'Erste Karte';
}

export function Crates({ player }: { player: Player }) {
  const ids = player.cards;
  const canPlace = S.placing !== null || !S.chal.length;
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => centerIn(strip.current, strip.current?.querySelector('#sel')));
  return (
    <div class="flex min-h-0 flex-1 flex-col gap-2 not-wide:gap-1 tall:flex-none">
      <div ref={strip} class="crates relative flex min-h-0 flex-1 items-end justify-center-safe gap-1 overflow-x-auto overflow-y-hidden rounded-[18px] px-3 pt-4 pb-3 [scrollbar-width:none] not-wide:rounded-xl not-wide:px-1.5 not-wide:pt-3 not-wide:pb-2 tall:h-[17cqh] tall:flex-none">
        {ids.flatMap((id, i) => [
          <Gap key={'g' + i} i={i} canPlace={canPlace} />,
          <Crate key={id} id={id} i={i} active={S.peek === i} />,
        ])}
        <Gap i={ids.length} canPlace={canPlace} />
      </div>
      <p class="m-0 h-7 flex-none truncate text-[15px] leading-7 not-wide:h-5 not-wide:text-[13px] not-wide:leading-5">{where(player)}</p>
    </div>
  );
}
