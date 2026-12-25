/* Parts shared by the play and reveal screens: the heads-up display and the HITSTER! call. */
import { Avatar, Figure } from '../characters/Figure';
import { turnOrder } from '../game/rules';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import { HudButtons } from './GameStage';

/** One player's score. On small stages the name is left out, the avatar and colour say who it is. */
function Plate({ i }: { i: number }) {
  const p = S.players[i];
  const cur = i === S.cur;
  return (
    <div class={`flex max-w-[190px] flex-1 items-center gap-2 rounded-xl border-b-4 border-(--pc) py-1 pr-2 pl-1.5 leading-tight not-wide:gap-0.5 not-wide:px-0.5 not-wide:py-0.5 ${cur ? 'bg-white text-dark' : 'bg-white/14'}`} style={{ '--pc': PLAYER_COLORS[i] }} title={p.name} aria-current={cur ? 'true' : undefined}>
      {cur
        /* the whole figure, so that the dance can be seen; the margins let it take no more room than the round avatar */
        ? <span class="-mx-1.5 -my-1 h-11 w-10 flex-none not-wide:-mx-1 not-wide:-my-0.5 not-wide:h-8 not-wide:w-7"><Figure id={p.char} mode="turn" /></span>
        : <span class="flex flex-none not-wide:[&_.av]:size-5!"><Avatar id={p.char} cls="sm" /></span>}
      <span class="grid flex-1">
        <b class="truncate text-sm not-wide:sr-only">{p.name}</b>
        <span class="flex flex-wrap items-center gap-x-2 text-[13px] font-bold tabular-nums not-wide:gap-x-1.5 not-wide:text-[11px]">
          <span>{p.cards.length}/{S.target}<span class="sr-only"> Karten</span></span>
          <span class="flex items-center gap-1"><i class="inline-block size-3 flex-none rounded-full border-2 border-dotted border-dark bg-lime" aria-hidden="true" />{p.chips}<span class="sr-only"> Chips</span></span>
        </span>
      </span>
    </div>
  );
}

/** Heads-up display of the game screens: who is on the move, everyone's score, fullscreen and exit. */
export const Head = () => (
  <header class="flex flex-none items-center gap-x-4 gap-y-2 compact:gap-x-3 tall:flex-wrap">
    <div class="grid max-w-[28%] flex-none tall:max-w-none tall:flex-1">
      <span class="text-[13px] leading-tight font-semibold opacity-80 not-wide:text-[11px]">Am Zug</span>
      <h1 class="truncate pb-0.5 text-[32px] not-wide:text-xl">{S.players[S.cur].name}</h1>
    </div>
    <div class="flex flex-1 justify-end gap-1.5 tall:order-last tall:basis-full tall:justify-start tall:gap-1">
      {turnOrder(S).map((i) => <Plate key={i} i={i} />)}
    </div>
    <HudButtons />
  </header>
);

/** The big slide-up when HITSTER! is called; it replays for every new call. */
export function HitsterOverlay() {
  if (!S.chal.length || !S.hsAt || Date.now() - S.hsAt > 2300) return null;
  return (
    <div key={S.hsAt} class="hs-show pointer-events-none absolute inset-x-0 bottom-0 z-40 flex items-end justify-center gap-[2cqw] px-4" aria-hidden="true">
      {S.chal.map((c) => {
        const o = S.players[c.pi];
        return (
          <div key={c.pi} class="grid w-[min(40cqw,45cqh,250px)] justify-items-center" style={{ '--pc': PLAYER_COLORS[c.pi] }}>
            <div class="hsfig relative aspect-[200/220] w-full"><Figure id={o.char} mode="pose" bg /></div>
            <div class="relative w-full -skew-x-8 rounded-t-[14px] bg-(--pc) px-2 pt-1.5 pb-2.5 text-center font-display text-[min(5.4cqw,6cqh,38px)] leading-none text-white [text-shadow:0_3px_0_rgba(0,0,0,.28)]">
              HITSTER!<small class="block truncate font-sans text-[15px] font-bold [text-shadow:none]">{o.name}</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
