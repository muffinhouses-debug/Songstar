/* A player's timeline as a row of song cards. Controllers and arrow keys move from gap to gap;
   clicking a card shows its whole title and the artist. */
import { useEffect, useRef } from 'preact/hooks';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { Player } from '../types';
import { decadeBg } from './Card';
import { centerIn } from './GameStage';

/** The face of a song card in a row: year and title on the decade's colour. `was` is the year it showed before a correction. */
export function YearCard({ id, was, class: cls = '' }: { id: number; was?: number; class?: string }) {
  const s = S.pool[id];
  return (
    <span class={`flex flex-col justify-between gap-1 overflow-hidden rounded-[14px] p-2 [container-type:inline-size] text-left text-dark not-wide:rounded-lg not-wide:p-1.5 ${decadeBg(s.y)} ${cls}`}>
      <span class="flex-none font-display text-[clamp(14px,34cqw,32px)] leading-none tracking-[-.03em] not-wide:text-[clamp(13px,30cqw,20px)]">{s.y}</span>
      <span class="line-clamp-4 flex-none font-sans text-[clamp(13px,14cqw,16px)] leading-[1.2] font-bold wrap-break-word not-wide:line-clamp-2 not-wide:text-[11px] not-wide:leading-[1.15]">{was === undefined || was === s.y ? s.t : <s aria-label={`vorher ${was}`}>{was}</s>}</span>
    </span>
  );
}

function SongCard({ id, i, active }: { id: number; i: number; active: boolean }) {
  const s = S.pool[id];
  return (
    <button
      class={`flex h-full max-w-[150px] min-w-[84px] flex-[1_1_118px] rounded-[14px] border-0 bg-transparent p-0 transition-transform not-wide:min-w-[72px] not-wide:rounded-lg ${active ? '-translate-y-2 shadow-[0_0_0_3px_var(--color-dark),0_0_0_7px_var(--color-lime)] not-wide:-translate-y-0.5 not-wide:shadow-[0_0_0_2px_var(--color-dark),0_0_0_4px_var(--color-lime)]' : 'hover:-translate-y-1'}`}
      id={active ? 'sel' : undefined}
      aria-label={`Karte ${s.y}: ${s.t}${active ? ` von ${s.a}` : ''}`}
      aria-pressed={active}
      onClick={() => play('peek', i)}
    >
      <YearCard id={id} class="size-full" />
    </button>
  );
}

function Gap({ i, canPlace }: { i: number; canPlace: boolean }) {
  const chosen = S.slot === i;
  const c = S.chal.find((x) => x.slot === i);
  const cursor = S.cursor === i;
  if (chosen || c)
    return (
      <div class="flex h-full w-[72px] flex-none items-center justify-center not-wide:w-14" id={chosen && S.cursor === null ? 'sel' : undefined} style={{ '--pc': c ? PLAYER_COLORS[c.pi] : 'var(--color-lime)' }}>
        <div class="drop grid size-[68px] place-items-center rounded-full border-[6px] not-wide:size-[52px] not-wide:border-4 not-wide:text-lg border-(--pc) bg-dark font-display text-2xl text-(--pc) shadow-[0_0_0_4px_rgba(0,0,0,.25)]">
          {c ? `P${c.pi + 1}` : '?'}
        </div>
      </div>
    );
  if (!canPlace) return <span class="w-2 flex-none" aria-hidden="true" />;
  return (
    <button
      class={`group flex h-full min-w-6 max-w-14 flex-[1_1_24px] items-center justify-center border-0 bg-transparent p-0 ${cursor ? 'text-lime' : 'text-white/55 hover:text-white'}`}
      id={cursor ? 'sel' : undefined}
      aria-label="Hier einordnen"
      onClick={() => play('slot', i)}
    >
      <span class={`grid size-full place-items-center rounded-xl border-2 border-dashed text-2xl font-bold ${cursor ? 'border-lime bg-lime/25' : 'border-current group-hover:bg-white/10'}`}>+</span>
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
  if (i == null) return 'Wähle mit Stick, Pfeiltasten oder Tippen eine Lücke zwischen den Karten.';
  const before = ids[i - 1] !== undefined ? S.pool[ids[i - 1]].y : null;
  const after = ids[i] !== undefined ? S.pool[ids[i]].y : null;
  return before && after ? `Zwischen ${before} und ${after}` : before ? `Nach ${before}` : after ? `Vor ${after}` : 'Erste Karte';
}

export function CardRow({ player }: { player: Player }) {
  const ids = player.cards;
  const canPlace = S.placing !== null || !S.locked;
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => centerIn(strip.current, strip.current?.querySelector('#sel')));
  return (
    <div class="flex min-h-0 flex-1 flex-col gap-2 not-wide:gap-1 wide:flex-none tall:flex-none">
      <div ref={strip} class="relative flex min-h-0 flex-1 items-stretch justify-center-safe gap-0.5 overflow-x-auto overflow-y-hidden rounded-[18px] bg-black/20 px-3 pt-4 pb-3 wide:h-[clamp(190px,30cqh,250px)] wide:flex-none [scrollbar-width:none] not-wide:rounded-xl not-wide:px-1.5 not-wide:pt-3 not-wide:pb-2 tall:h-[17cqh] tall:flex-none">
        {ids.flatMap((id, i) => [
          <Gap key={'g' + i} i={i} canPlace={canPlace} />,
          <SongCard key={id} id={id} i={i} active={S.peek === i} />,
        ])}
        <Gap i={ids.length} canPlace={canPlace} />
      </div>
      <p class="m-0 h-7 flex-none truncate text-[15px] leading-7 not-wide:h-5 not-wide:text-[13px] not-wide:leading-5">{where(player)}</p>
    </div>
  );
}
