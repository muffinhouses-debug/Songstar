import { Button } from './components/ui';
import { toSetup, update } from './game/actions';
import { Draw } from './screens/Draw';
import { End } from './screens/End';
import { Play } from './screens/Play';
import { Reveal } from './screens/Reveal';
import { Select } from './screens/Select';
import { Setup } from './screens/Setup';
import { S, useStore } from './store';

const SCREENS = { setup: Setup, select: Select, play: Play, reveal: Reveal, draw: Draw, end: End };

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.phase === 'select') update(() => (S.phase = 'setup'));
});

export function App() {
  useStore();
  const Screen = SCREENS[S.phase];
  return (
    <div class="mx-auto max-w-[1180px] px-[max(4vw,16px)] pt-[18px] pb-10">
      <div class="mb-[18px] flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 font-display text-[22px] tracking-[-.02em]">
          <i class="inline-block size-7 rounded-full bg-[radial-gradient(circle,var(--color-lime)_0_22%,var(--color-dark)_23%_100%)] shadow-[inset_0_0_0_4px_#262a3a]" />
          Hitster
        </div>
        {S.phase !== 'setup' && <Button variant="ghost" size="sm" onClick={toSetup}>Zum Setup</Button>}
      </div>
      <main><Screen /></main>
    </div>
  );
}
