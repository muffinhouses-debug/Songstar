/* Parts shared by the play and reveal screens: player bar, HITSTER! bench and the turn header. */
import { Avatar, Figure } from '../characters/Figure';
import { chipTxt, PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { LastReveal } from '../types';

export const STAGE =
  'stage-glow relative grid justify-items-center gap-3 overflow-hidden rounded-[26px] px-4 pt-[18px] pb-5 text-center';
export const GAME_GRID = 'grid grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start gap-5 max-[860px]:grid-cols-1';

export const PlayerBar = () => (
  <div class="mb-3.5 flex gap-2 overflow-x-auto pb-1.5 [scrollbar-width:none]">
    {S.players.map((p, i) => (
      <div key={i} class={`flex flex-none items-center gap-2.5 rounded-full py-[5px] pr-4 pl-[5px] ${i === S.cur ? 'bg-white text-dark' : 'bg-white/14'}`}>
        <Avatar id={p.char} />
        <span class="grid leading-[1.15]">
          <b class="text-[15px]">{p.name}</b>
          <small class="whitespace-nowrap text-[13px] opacity-75">{p.cards.length}/{S.target} Karten · {chipTxt(p.chips)}</small>
        </span>
      </div>
    ))}
  </div>
);

/** Header of the game screens: who is on the move, and everyone's score in small. */
export const Head = () => (
  <div class="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div class="grid">
      <span class="text-sm font-semibold opacity-80">Am Zug</span>
      <h1 class="text-[clamp(32px,5vw,52px)]">{S.players[S.cur].name}</h1>
    </div>
    <div class="flex flex-wrap gap-1.5">
      {S.players.map((p, i) => (
        <div key={i} class={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[13px] ${i === S.cur ? 'bg-white text-dark' : 'bg-white/14'}`} title={p.name}>
          <Avatar id={p.char} cls="sm" />
          <b class="max-w-[9ch] truncate">{p.name}</b>
          <span class="flex items-center gap-1 whitespace-nowrap opacity-85">{p.cards.length}/{S.target}<i class="ml-1 inline-block size-3 rounded-full border-2 border-dotted border-dark bg-lime" aria-hidden="true" />{p.chips}<span class="sr-only"> Chips</span></span>
        </div>
      ))}
    </div>
  </div>
);

export const Turn = () => (
  <div class="relative grid">
    <span class="text-sm font-semibold opacity-80">Am Zug</span>
    <strong class="font-display text-[clamp(28px,5vw,40px)] font-normal leading-[1.05] tracking-[-.02em]">{S.players[S.cur].name}</strong>
  </div>
);

export const Spot = ({ mode, children }: { mode: 'dance' | 'cheer' | 'sad'; children?: preact.ComponentChildren }) => (
  <div class="relative flex w-full flex-wrap items-end justify-center gap-3">
    <div class="figbox relative aspect-[200/220] w-[min(60vw,230px)]"><Figure id={S.players[S.cur].char} mode={mode} bg /></div>
    {children}
  </div>
);

export function Bench({ last }: { last: LastReveal | null }) {
  if (!S.chal.length) return null;
  return (
    <div class="relative flex w-full flex-wrap justify-center gap-2">
      {S.chal.map((c) => {
        const o = S.players[c.pi];
        return (
          <div key={c.pi} class={`grid w-[78px] justify-items-center ${!last && c.pi === S.hsNew ? 'hs-enter' : ''}`} style={{ '--pc': PLAYER_COLORS[c.pi] }}>
            <div class="bfw relative aspect-[200/220] w-[78px]"><Figure id={o.char} mode={!last ? 'pose' : last.thief === c.pi ? 'cheer' : 'sad'} bg /></div>
            <small class="max-w-full truncate rounded-full bg-(--pc) px-2 py-px text-xs font-bold text-dark">{o.name}</small>
          </div>
        );
      })}
    </div>
  );
}

/** The big slide-up when HITSTER! is called; it replays for every new call. */
export function HitsterOverlay() {
  if (!S.chal.length || !S.hsAt || Date.now() - S.hsAt > 2300) return null;
  return (
    <div key={S.hsAt} class="hs-show pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-end justify-center gap-[2vw] px-4" aria-hidden="true">
      {S.chal.map((c) => {
        const o = S.players[c.pi];
        return (
          <div key={c.pi} class="grid w-[min(40vw,250px)] justify-items-center" style={{ '--pc': PLAYER_COLORS[c.pi] }}>
            <div class="hsfig relative aspect-[200/220] w-full"><Figure id={o.char} mode="pose" bg /></div>
            <div class="relative w-full -skew-x-8 rounded-t-[14px] bg-(--pc) px-[18px] pt-1.5 pb-2.5 text-center font-display text-[clamp(24px,5vw,42px)] leading-none text-white [text-shadow:0_3px_0_rgba(0,0,0,.28)]">
              HITSTER!<small class="block font-sans text-[15px] font-bold [text-shadow:none]">{o.name}</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}
