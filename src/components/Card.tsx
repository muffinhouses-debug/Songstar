import { TRANSITIONS } from '../lib/transitions';
import { S } from '../store';

export const decadeBg = (y: number) =>
  y < 1990 ? 'bg-pink' : y < 2000 ? 'bg-sky' : y < 2010 ? 'bg-orange' : y < 2020 ? 'bg-white' : 'bg-lime';

export const transitionClass = () => (S.txNew && S.tx ? 'tx-' + S.tx : '');

/** The extra layers some transitions need on top of the card. */
export function TransitionOverlay() {
  if (!S.txNew) return null;
  if (S.tx === 'curtains') return <><i class="ov cur l" /><i class="ov cur r" /></>;
  if (S.tx === 'blinds')
    return <>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} class="ov bl" style={{ top: (i * 16.67).toFixed(2) + '%', animationDelay: i * 0.06 + 's' }} />)}</>;
  return null;
}

export const TransitionName = () =>
  S.txNew && S.tx ? (
    <span class="text-[13px] font-bold opacity-85">Übergang: {TRANSITIONS.find((x) => x[0] === S.tx)?.[1]}</span>
  ) : null;

const SIZES = {
  timeline: { box: 'w-[118px]', year: 'text-[34px]', title: 'text-[13px] line-clamp-3', artist: 'text-[13px]' },
  verdict: { box: 'w-[clamp(150px,30vw,200px)]', year: 'text-[clamp(44px,7vw,60px)]', title: 'text-base line-clamp-4', artist: 'text-sm' },
  rank: { box: 'w-[72px] p-2!', year: 'text-xl', title: 'text-[11px] line-clamp-2', artist: 'text-[11px]' },
};

export function Card({ id, size = 'timeline', isNew, reveal }: { id: number; size?: keyof typeof SIZES; isNew?: boolean; reveal?: boolean }) {
  const s = S.pool[id];
  const c = SIZES[size];
  return (
    <div
      class={`relative flex aspect-[3/4] flex-none flex-col justify-between overflow-hidden rounded-[14px] p-2.5 text-left text-dark ${c.box} ${decadeBg(s.y)} ${isNew ? 'card-new shadow-[0_0_0_4px_#fff,0_0_0_8px_var(--color-dark)]' : ''} ${reveal ? transitionClass() : ''}`}
    >
      {reveal && <TransitionOverlay />}
      <div class={`font-display leading-none tracking-[-.03em] ${c.year}`}>{s.y}</div>
      <div>
        <div class={`overflow-hidden font-bold leading-[1.2] ${c.title}`}>{s.t}</div>
        <div class={`truncate leading-[1.2] opacity-75 ${c.artist}`}>{s.a}</div>
      </div>
    </div>
  );
}

export function Tags({ id, class: cls = '', tagClass = 'bg-white/18' }: { id: number; class?: string; tagClass?: string }) {
  const s = S.pool[id];
  return (
    <div class={`flex flex-wrap gap-1.5 ${cls}`}>
      {[...s.w, s.pl].map((w, i) => <span key={i} class={`whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold ${tagClass}`}>{w}</span>)}
    </div>
  );
}
