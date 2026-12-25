/* Chips: the stack of the player on the move, and the HITSTER! corner with the hand that slams chips. */
import { Avatar } from '../characters/Figure';
import { play } from '../game/actions';
import { canCall } from '../game/rules';
import { chipTxt, PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import { PadHint } from './PadIcon';
import { Button } from './ui';

/** One chip in side view, for stacks. */
const ChipDisc = ({ y, color = 'var(--color-lime)' }: { y: number; color?: string }) => (
  <g transform={`translate(0 ${y})`}>
    <ellipse cx="50" cy="12" rx="40" ry="12" fill="#10121a" />
    <rect x="10" y="4" width="80" height="8" fill={color} />
    <ellipse cx="50" cy="4" rx="40" ry="12" fill={color} stroke="#10121a" stroke-width="3" />
    <ellipse cx="50" cy="4" rx="24" ry="7" fill="none" stroke="#10121a" stroke-width="3" stroke-dasharray="5 5" />
  </g>
);

export function ChipStack({ n, class: cls = '' }: { n: number; class?: string }) {
  const shown = Math.min(n, 6);
  return (
    <svg class={cls} viewBox="-2 -8 104 104" aria-hidden="true">
      {shown === 0 && <ellipse cx="50" cy="82" rx="40" ry="12" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="3" stroke-dasharray="6 6" />}
      {Array.from({ length: shown }, (_, k) => <ChipDisc key={k} y={78 - k * 12} />)}
    </svg>
  );
}

const SPEND = 'flex-wrap gap-y-0.5! py-1 leading-tight whitespace-nowrap not-wide:flex-col not-wide:gap-0 not-wide:px-1! not-wide:text-[13px]!';

export function ChipBox() {
  const p = S.players[S.cur];
  return (
    <div class="flex flex-none items-center gap-4 rounded-[22px] bg-(--soft) p-3 not-wide:rounded-none not-wide:bg-transparent not-wide:p-0 tall:order-3">
      <div class="flex flex-none items-center gap-2 not-wide:hidden">
        <ChipStack n={p.chips} class="w-16 flex-none" />
        <div>
          <div class="font-display text-[44px] leading-none">{p.chips}</div>
          <div class="text-sm font-bold opacity-85">{p.chips === 1 ? 'Chip' : 'Chips'}</div>
        </div>
      </div>
      <div class="grid flex-1 gap-2 not-wide:grid-cols-2">
        <Button variant="ghost" size="sm" class={SPEND} disabled={p.chips < S.cost || S.locked} onClick={() => play('buy')}>Karte holen <small>{chipTxt(S.cost)}</small><PadHint press="left" label="Karte holen" by="active" hold class="ml-0! basis-full justify-center text-xs! leading-none [&_svg]:size-4!" /></Button>
        <Button variant="ghost" size="sm" class={SPEND} disabled={p.chips < 1 || !S.deck.length || S.locked} onClick={() => play('skip')}>Überspringen <small>1 Chip</small><PadHint press="decline" label="überspringen" by="active" hold class="ml-0! basis-full justify-center text-xs! leading-none [&_svg]:size-4!" /></Button>
      </div>
    </div>
  );
}

/** Placeholder for the HITSTER! animation (a hand slamming chips); a GIF can replace it later. */
function Slam({ color }: { color: string }) {
  return (
    <svg class="slam h-full max-h-[150px] w-auto" viewBox="0 0 160 150" aria-hidden="true">
      <g class="slam-chips">
        <ChipDisc y={112} color={color} />
        <g transform="translate(30 0)"><ChipDisc y={100} color={color} /></g>
      </g>
      <g class="slam-hand" stroke="#10121a" stroke-width="5" stroke-linejoin="round" fill="#ffd2b0">
        <path d="M46 92 C40 70 44 52 56 50 L60 20 C61 12 72 12 72 20 L73 46 L76 14 C77 6 88 6 88 14 L88 46 L92 18 C93 10 104 10 104 18 L102 50 L108 30 C110 22 120 24 119 32 L112 80 C110 96 98 104 80 104 L64 104 C54 104 49 100 46 92 Z" />
      </g>
      <g class="slam-burst" stroke={color} stroke-width="6" stroke-linecap="round">
        <path d="M18 120 L4 112 M20 136 L4 142 M140 112 L156 104 M142 132 L158 138" />
      </g>
    </svg>
  );
}

export function HitsterZone() {
  const p = S.players[S.cur];
  const fresh = S.hsAt && Date.now() - S.hsAt < 2300;
  return (
    <div class="hzone relative flex flex-none flex-col gap-3 overflow-hidden rounded-[22px] p-4 not-wide:rounded-2xl not-wide:p-1.5 tall:order-4">
      <div class="flex h-[128px] items-end not-wide:hidden justify-center gap-4">
        {S.chal.length ? S.chal.map((c) => (
          <div key={c.pi + '-' + (fresh ? S.hsAt : 0)} class="grid min-w-0 flex-[0_1_auto] justify-items-center gap-1" style={{ '--pc': PLAYER_COLORS[c.pi] }}>
            <div class="h-[92px]"><Slam color={PLAYER_COLORS[c.pi]} /></div>
            <span class="max-w-full -skew-x-8 truncate rounded-md bg-(--pc) px-3 py-0.5 font-display text-base leading-tight text-white [text-shadow:0_2px_0_rgba(0,0,0,.3)]">HITSTER! {S.players[c.pi].name}</span>
          </div>
        )) : (
          <p class="m-0 max-w-[46ch] self-center text-center text-[15px] opacity-85">
            {!S.locked ? `Hitster! geht, sobald ${p.name} eingeloggt hat.` : `Liegt ${p.name} falsch? Ruft Hitster! für 1 Chip und legt die Karte woanders hin.`}
          </p>
        )}
      </div>
      <div class="flex justify-center gap-2 not-wide:gap-1">
        {S.players.map((o, i) => {
          if (i === S.cur) return null;
          const c = S.chal.find((x) => x.pi === i);
          const disabled = !canCall(S, i);
          const status = c ? (c.slot === null ? 'wählt eine Lücke …' : 'ist dabei') : o.chips < 1 ? 'keine Chips' : 'Hitster!';
          return (
            <button key={i} class="group flex min-h-[52px] max-w-[220px] flex-1 items-center gap-2 overflow-hidden rounded-full not-wide:min-h-11 not-wide:justify-center not-wide:rounded-xl not-wide:px-1.5 border-0 bg-(--pc) py-1 pr-4 pl-1 text-left text-dark disabled:cursor-not-allowed disabled:bg-white/14 disabled:text-white" style={{ '--pc': PLAYER_COLORS[i] }} disabled={disabled} onClick={() => play('hitster', i)}>
              <span class="flex flex-none group-disabled:opacity-60 not-wide:hidden"><Avatar id={o.char} /></span>
              <span class="not-wide:text-center"><b class="block truncate font-display text-[15px] not-wide:text-[13px] font-normal leading-[1.1]">{o.name}</b><small class="block truncate text-xs font-bold not-wide:text-[11px]">{status}</small></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
