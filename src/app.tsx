import { ControllerOrder } from './components/ControllerOrder';
import { PhonesDialog, phonesOpen } from './components/Phones';
import { GameStage } from './components/GameStage';
import { YearFix } from './components/YearFix';
import { SettingsDialog, settingsOpen } from './components/Settings';
import { play, update } from './game/actions';
import { browse, placeStep } from './input/commands';
import { run } from './input/controller';
import { orderOpen } from './input/order';
import { Draw } from './screens/Draw';
import { End } from './screens/End';
import { Order } from './screens/Order';
import { Play } from './screens/Play';
import { Reveal } from './screens/Reveal';
import { Select } from './screens/Select';
import { Setup } from './screens/Setup';
import { Lobby } from './screens/Lobby';
import { S, useStore } from './store';

const SCREENS = { setup: Setup, lobby: Lobby, select: Select, order: Order, play: Play, reveal: Reveal, draw: Draw, end: End };

export const startKeys = (signal: AbortSignal) => document.addEventListener('keydown', (e) => {
  if (settingsOpen() || orderOpen() || phonesOpen() || S.yearEdit) return;
  if (e.key === 'Escape' && (S.phase === 'select' || S.phase === 'lobby')) update(() => (S.phase = S.phase === 'select' ? 'lobby' : 'setup'));
  /* arrows and Enter browse the timeline like a controller stick */
  const el = e.target as HTMLElement;
  if (S.phase !== 'play' || el.closest?.('input, textarea, select') || e.altKey || e.ctrlKey || e.metaKey) return;
  const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  if (dir) {
    const c = S.placing !== null ? placeStep(S, dir) : browse(S, dir);
    if (c) run(c);
    e.preventDefault();
  } else if (e.key === 'Enter' && !el.closest?.('button, a')) {
    if (S.placing !== null) {
      if (S.cursor !== null) play('slot', S.cursor);
    } else if (S.slot !== null) play('lock');
    e.preventDefault();
  }
}, { signal });

export function App() {
  useStore();
  const Screen = SCREENS[S.phase];
  if (S.phase !== 'setup') return <GameStage key="game"><Screen /><SettingsDialog /><YearFix /><ControllerOrder /><PhonesDialog /></GameStage>;
  return (
    <div class="mx-auto max-w-[1180px] px-[max(4vw,16px)] pt-[18px] pb-10">
      <div class="mb-[18px] flex items-center gap-2.5 font-display text-[22px] tracking-[-.02em]">
        <i class="inline-block size-7 rounded-full bg-[radial-gradient(circle,var(--color-lime)_0_22%,var(--color-dark)_23%_100%)] shadow-[inset_0_0_0_4px_#262a3a]" />
        Hitster
      </div>
      <main><Screen /></main>
      <ControllerOrder />
    </div>
  );
}
