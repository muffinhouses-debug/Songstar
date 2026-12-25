import type { ComponentChildren, JSX } from 'preact';
import { update } from '../game/actions';
import { S } from '../store';

export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z" /></svg>
);
export const PauseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4h4v16H6zm8 0h4v16h-4z" /></svg>
);
export const UploadIcon = () => (
  <svg class="size-[22px] flex-none" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12 16V4m-5 5 5-5 5 5M5 20h14" />
  </svg>
);

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full border-0 font-bold no-underline transition-[transform,box-shadow] duration-100 active:translate-y-[3px] disabled:opacity-40 disabled:cursor-not-allowed [&_svg]:size-[18px] [&_svg]:flex-none';
const VARIANTS = {
  lime: 'bg-lime text-dark shadow-[0_4px_0_rgba(0,0,0,.28)] active:shadow-none',
  ghost: 'bg-transparent text-white shadow-[inset_0_0_0_2px_rgba(255,255,255,.6)]',
  white: 'bg-white text-dark shadow-[0_4px_0_rgba(0,0,0,.28)] active:shadow-none',
  player: 'bg-(--pc) text-dark',
};
const SIZES = { md: 'min-h-12 px-5', sm: 'min-h-11 px-4 text-[15px]', lg: 'min-h-14 px-7 text-lg' };

interface Look {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}
export const btn = ({ variant = 'lime', size = 'md' }: Look = {}) => `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;

export function Button({ variant, size, class: cls = '', ...rest }: Look & JSX.IntrinsicElements['button']) {
  return <button {...(rest as object)} class={`${btn({ variant, size })} ${cls}`} />;
}

export const Panel = ({ class: cls = '', children }: { class?: string; children: ComponentChildren }) => (
  <div class={`bg-(--soft) rounded-[22px] p-[clamp(16px,3vw,28px)] ${cls}`}>{children}</div>
);

/** A row of pill buttons where one is selected. */
export function Segmented<T extends string | number>(props: {
  options: [T, string][];
  value: T;
  onPick: (v: T) => void;
  class?: string;
}) {
  return (
    <div class={`flex flex-wrap gap-1.5 ${props.class || ''}`}>
      {props.options.map(([v, label]) => (
        <button
          key={v}
          class="min-h-11 rounded-full border-0 bg-white/18 px-4 font-bold text-white aria-pressed:bg-white aria-pressed:text-dark"
          aria-pressed={props.value === v}
          onClick={() => props.onPick(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** A collapsible section that remembers whether it is open. */
export function Details({ k, summary, class: cls = 'mt-4', children }: { k: string; summary: string; class?: string; children: ComponentChildren }) {
  return (
    <details class={cls} open={!!S.open[k]} onToggle={(e) => {
      const open = e.currentTarget.open;
      if (open !== !!S.open[k]) update(() => (S.open[k] = open));
    }}>
      <summary class="flex min-h-11 cursor-pointer items-center font-bold">{summary}</summary>
      {children}
    </details>
  );
}
