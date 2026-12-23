/* A player's timeline as record crates with their years. Browsing lands on gaps (to place the song)
   and on crates (to see the song that lies there); controllers and arrow keys do the same. */
import { useEffect } from 'preact/hooks';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { Player } from '../types';
import { decadeBg } from './Card';

function Crate({ id, i, active }: { id: number; i: number; active: boolean }) {
  const s = S.pool[id];
  return (
    <button
      class={`crate group relative flex w-[118px] flex-none flex-col items-center justify-end border-0 bg-transparent p-0 pt-3 transition-transform ${active ? '-translate-y-2' : 'hover:-translate-y-1'}`}
      id={active ? 'sel' : undefined}
      aria-label={`Kiste ${s.y}${active ? `: ${s.t} von ${s.a}` : ''}`}
      aria-pressed={active}
      onClick={() => play('peek', i)}
    >
      <span class="relative flex h-[58px] w-[96px] items-end justify-center" aria-hidden="true">
        {[-9, 0, 8].map((r, k) => (
          <span key={k} class={`absolute bottom-0 h-[56px] w-[58px] rounded-[4px] border-2 border-dark/70 ${decadeBg(s.y)}`} style={{ transform: `translateX(${(k - 1) * 20}px) rotate(${r}deg)`, zIndex: k }} />
        ))}
      </span>
      <span class={`crate-box relative z-3 grid h-[78px] w-full place-items-center rounded-[10px] border-3 ${active ? 'border-lime' : 'border-dark'}`}>
        <span class="rounded-md bg-white px-2 py-0.5 font-display text-[26px] leading-none tracking-[-.03em] text-dark">{s.y}</span>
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
      <div class="flex w-[92px] flex-none items-end justify-center pb-3" id={chosen ? 'sel' : undefined} style={{ '--pc': c ? PLAYER_COLORS[c.pi] : 'var(--color-lime)' }}>
        <div class="drop grid size-[84px] place-items-center rounded-full border-[6px] border-(--pc) bg-dark font-display text-2xl text-(--pc) shadow-[0_0_0_4px_rgba(0,0,0,.25)]">
          {c ? `P${c.pi + 1}` : '?'}
        </div>
      </div>
    );
  if (!canPlace) return <span class="w-5 flex-none" aria-hidden="true" />;
  return (
    <button
      class={`group flex w-9 flex-none items-end justify-center border-0 bg-transparent p-0 pb-3 ${cursor ? 'text-lime' : 'text-white/55 hover:text-white'}`}
      id={cursor ? 'sel' : undefined}
      aria-label="Hier einordnen"
      onClick={() => play('slot', i)}
    >
      <span class={`grid h-[110px] w-full place-items-center rounded-xl border-2 border-dashed text-2xl font-bold ${cursor ? 'border-lime bg-lime/25' : 'border-current group-hover:bg-white/10'}`}>+</span>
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
  useEffect(() => {
    document.getElementById('sel')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });
  return (
    <div class="grid gap-3">
      <div class="crates flex min-h-[200px] items-end gap-1 overflow-x-auto rounded-[18px] px-3 pt-4 pb-3 [scrollbar-width:thin]">
        {ids.flatMap((id, i) => [
          <Gap key={'g' + i} i={i} canPlace={canPlace} />,
          <Crate key={id} id={id} i={i} active={S.peek === i} />,
        ])}
        <Gap i={ids.length} canPlace={canPlace} />
      </div>
      <p class="m-0 min-h-7 text-[15px]">{where(player)}</p>
    </div>
  );
}
