import { useEffect } from 'preact/hooks';
import { Avatar } from '../characters/Figure';
import { MiniCard, SongControls } from '../components/Mystery';
import { Bench, GAME_GRID, HitsterOverlay, PlayerBar, Spot, STAGE, Turn } from '../components/Stage';
import { Timeline } from '../components/Timeline';
import { Button, Panel } from '../components/ui';
import { play } from '../game/actions';
import { freeSlots } from '../game/rules';
import { chipTxt, PLAYER_COLORS } from '../lib/util';
import { S } from '../store';

const Chips = ({ n }: { n: number }) => (
  <>
    {Array.from({ length: Math.min(n, 5) }, (_, i) => <i key={i} class="inline-block size-5 flex-none rounded-full border-4 border-dotted border-dark bg-lime" />)}
    {n > 5 && '+'}
  </>
);

function HitsterRow() {
  const p = S.players[S.cur];
  const placing = S.placing !== null;
  return (
    <div class="mt-4 border-t border-white/20 pt-4">
      <span class="text-sm font-semibold opacity-80">
        {S.slot === null ? `Hitster! geht, sobald ${p.name} eine Lücke gewählt hat.` : `Liegt ${p.name} falsch? Ruft Hitster! für 1 Chip und legt die Karte woanders hin.`}
      </span>
      <div class="mt-2 flex flex-wrap gap-2">
        {S.players.map((o, i) => {
          if (i === S.cur) return null;
          const c = S.chal.find((x) => x.pi === i);
          const disabled = S.slot === null || placing || !!c || o.chips < 1 || freeSlots(S) < 1;
          const status = c ? (c.slot === null ? 'wählt eine Lücke …' : 'ist dabei') : o.chips < 1 ? 'keine Chips' : 'Hitster!';
          return (
            <button key={i} class="group flex min-h-[52px] items-center gap-2 rounded-full border-0 bg-(--pc) py-1 pr-4 pl-1 text-left text-dark disabled:cursor-not-allowed disabled:bg-white/14 disabled:text-white" style={{ '--pc': PLAYER_COLORS[i] }} disabled={disabled} onClick={() => play('hitster', i)}>
              <span class="flex group-disabled:opacity-60"><Avatar id={o.char} /></span>
              <span><b class="block font-display text-[15px] font-normal leading-[1.1]">{o.name}</b><small class="text-xs font-bold">{status}</small></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Play() {
  const p = S.players[S.cur];
  const placer = S.placing !== null ? S.chal[S.placing] : null;
  useEffect(() => {
    document.getElementById('sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  return (
    <>
      <PlayerBar />
      <section class={GAME_GRID}>
        <div class={`${STAGE} bg-[linear-gradient(180deg,#141a8f,#0d1263)]`}>
          <Turn />
          <Spot mode="dance"><MiniCard /></Spot>
          <SongControls />
          <Bench last={null} />
        </div>
        <Panel>
          <div class="mb-2.5 flex flex-wrap items-baseline justify-between gap-2.5">
            <h2 class="text-[clamp(22px,3vw,28px)]">Zeitleiste von {p.name}</h2>
            <span class="text-sm opacity-85">
              {placer
                ? <><b style={{ color: PLAYER_COLORS[placer.pi] }}>{S.players[placer.pi].name}</b>: Tippe auf eine andere Lücke</>
                : S.chal.length ? 'Hitster! läuft' : `${p.cards.length} von ${S.target} Karten · Tippe auf eine Lücke`}
            </span>
          </div>
          <Timeline player={p} interactive />
          <div class="mt-3.5 flex flex-wrap items-center gap-2.5">
            <Button variant="white" disabled={S.slot === null || !!placer} onClick={() => play('lock')}>Einloggen &amp; aufdecken</Button>
            <p class="m-0 flex-[1_1_220px] text-sm opacity-85">Gleiches Jahr wie die Nachbarkarte zählt als richtig.</p>
          </div>
          <div class="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/20 pt-4">
            <span class="mr-auto inline-flex items-center gap-1 whitespace-nowrap font-bold"><Chips n={p.chips} /> {chipTxt(p.chips)}</span>
            <Button variant="ghost" size="sm" disabled={p.chips < S.cost || S.chal.length > 0} onClick={() => play('buy')}>Karte holen · {chipTxt(S.cost)}</Button>
            <Button variant="ghost" size="sm" disabled={p.chips < 1 || !S.deck.length || S.chal.length > 0} onClick={() => play('skip')}>Überspringen · 1 Chip</Button>
          </div>
          {S.players.length > 1 && <HitsterRow />}
        </Panel>
      </section>
      <HitsterOverlay />
    </>
  );
}
