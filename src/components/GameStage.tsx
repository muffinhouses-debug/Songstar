/* The full-window stage of the game screens. Nothing in it scrolls the page: the stage is scaled to the window. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { toSetup } from '../game/actions';
import { fitStage } from '../lib/fit';
import { openOrder } from '../input/order';
import { masterSeat, padSignal, pads } from '../input/pads';
import { S } from '../store';
import { openSettings } from './Settings';
import { openPhones, PHONE_ICON } from './Phones';
import { phoneSeats, roomSignal } from '../remote/host';

export function GameStage({ children }: { children: ComponentChildren }) {
  const shell = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(() => fitStage(window.innerWidth, window.innerHeight));
  useLayoutEffect(() => {
    const el = shell.current!;
    const measure = () => el.clientWidth && el.clientHeight && setFit(fitStage(el.clientWidth, el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={shell} class="fixed inset-x-0 top-0 h-dvh touch-manipulation overflow-clip overscroll-none select-none">
      <main
        data-layout={fit.layout}
        class="stage relative flex origin-top-left flex-col gap-3 overflow-clip p-4 compact:gap-2 compact:p-2.5 tall:gap-2 tall:p-2.5"
        style={{ width: fit.width + 'px', height: fit.height + 'px', transform: `scale(${fit.scale})` }}
      >
        {children}
      </main>
    </div>
  );
}

const HUD_BUTTON =
  'grid size-11 flex-none place-items-center rounded-xl border-0 bg-white/14 text-white hover:bg-white/24 not-wide:size-10 [&_svg]:size-5';
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d={d} /></svg>
);

function FullscreenButton() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const label = on ? 'Vollbild beenden' : 'Vollbild';
  const toggle = () => (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return (
    <button class={HUD_BUTTON} aria-label={label} title={label} onClick={toggle}>
      <Icon d={on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
    </button>
  );
}

function OrderButton() {
  padSignal.useSubscribe();
  if (!pads.length) return null;
  return (
    <button class={HUD_BUTTON} aria-label="Controller anordnen" title="Controller anordnen" onClick={openOrder}>
      <Icon d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l1 5a2.2 2.2 0 0 1-4 1.6L16 14.5H8l-1.9 2.7a2.2 2.2 0 0 1-4-1.6l1-5A4.5 4.5 0 0 1 7.5 7zM8 9.3v3M6.5 10.8h3M16 10.8h.01" />
    </button>
  );
}

function PhonesButton() {
  roomSignal.useSubscribe();
  const n = phoneSeats().length;
  const label = n ? `Mit dem Handy mitspielen, ${n} verbunden` : 'Mit dem Handy mitspielen';
  return (
    <button class={`${HUD_BUTTON} relative`} aria-label={label} title={label} onClick={openPhones}>
      <Icon d={PHONE_ICON} />
      {n > 0 && <span class="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-lime text-xs font-bold text-dark" aria-hidden="true">{n}</span>}
    </button>
  );
}

function MenuHint() {
  padSignal.useSubscribe();
  /* during play the scores need the room */
  return pads.length && S.phase !== 'play' && S.phase !== 'reveal' ? <span class="mr-2 self-center text-sm opacity-75 not-wide:hidden">P{masterSeat() + 1}: Plus / Minus / Menü halten</span> : null;
}

export const HudButtons = () => (
  <div class="flex flex-none gap-1.5">
    <MenuHint />
    <OrderButton />
    <PhonesButton />
    <button class={HUD_BUTTON} aria-label="Einstellungen" title="Einstellungen" onClick={openSettings}><Icon d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5" /></button>
    <FullscreenButton />
    <button class={HUD_BUTTON} aria-label="Zum Setup" title="Zum Setup" onClick={toSetup}><Icon d="M6 6l12 12M18 6L6 18" /></button>
  </div>
);

/** Fills the free space and centres the largest square that fits in it. */
export const FitSquare = ({ class: cls = '', children }: { class?: string; children: ComponentChildren }) => (
  <div class={`grid min-h-0 w-full flex-1 place-items-center [container-type:size] ${cls}`}>
    <div class="relative size-[min(100cqw,100cqh)]">{children}</div>
  </div>
);

/** Moves a strip so that one of its children is in the middle, without scrolling anything else. */
export function centerIn(strip: HTMLElement | null, el: Element | null | undefined) {
  if (!strip || !el || strip.scrollWidth <= strip.clientWidth) return;
  const item = el as HTMLElement;
  strip.scrollTo({ left: item.offsetLeft + item.offsetWidth / 2 - strip.clientWidth / 2, behavior: 'smooth' });
}
