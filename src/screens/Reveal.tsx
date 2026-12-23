import { useEffect } from 'preact/hooks';
import { curFx, sourceOf } from '../audio/player';
import { AfterControls } from '../components/Audio';
import { Card, Tags, TransitionName } from '../components/Card';
import { Bench, GAME_GRID, PlayerBar, Spot, STAGE, Turn } from '../components/Stage';
import { Timeline } from '../components/Timeline';
import { Button, Panel } from '../components/ui';
import { play } from '../game/actions';
import { isOver } from '../game/rules';
import { andList, chipTxt } from '../lib/util';
import { S } from '../store';

export function Reveal() {
  const p = S.players[S.cur];
  const L = S.last!;
  const s = S.pool[L.id];
  const next = S.players[(S.cur + 1) % S.players.length];
  const chal = L.chal || [];
  const names = andList(chal.map((c) => S.players[c.pi].name));
  const many = chal.length > 1;
  const thief = L.thief != null ? S.players[L.thief] : null;
  const shown = thief || p;
  const hitsterText = !chal.length ? ''
    : L.ok ? `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen und den Chip verloren.`
    : thief ? `HITSTER! ${thief.name} lag richtig und schnappt sich die Karte.`
    : `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen, lag${many ? 'en' : ''} aber auch daneben.`;
  const head = L.how === 'buy' ? 'Eingelöst!' : L.ok ? 'Richtig!' : 'Daneben.';
  const text = L.how === 'buy'
    ? `${p.name} holt die Karte für ${chipTxt(S.cost)}. „${s.t}“ von ${s.a} ist von ${s.y} und liegt jetzt an der richtigen Stelle.`
    : L.ok ? `„${s.t}“ von ${s.a} kam ${s.y} raus und bleibt bei ${p.name}.`
    : `„${s.t}“ von ${s.a} ist von ${s.y}. Die Karte fliegt raus.`;

  useEffect(() => {
    document.querySelector('.card-new')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  });

  return (
    <>
      <PlayerBar />
      <section class={GAME_GRID}>
        <div class={`${STAGE} ${L.ok ? 'bg-[linear-gradient(180deg,#1a7a3c,#0d3f22)]' : 'bg-[linear-gradient(180deg,#5a1a44,#2a0d22)]'}`}>
          <Turn />
          <Spot mode={L.ok ? 'cheer' : 'sad'} />
          <div class={`pop relative font-display text-[clamp(36px,6vw,52px)] leading-none tracking-[-.02em] ${L.ok ? 'text-lime' : 'text-pink'}`}>{head}</div>
          <Bench last={L} />
          {sourceOf(s) && <div class="flex flex-wrap items-center justify-center gap-2.5"><AfterControls fx={s.f ? curFx() : 'normal'} /></div>}
        </div>
        <Panel>
          <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[22px] max-[560px]:grid-cols-1 max-[560px]:justify-items-start">
            <div class="grid justify-items-start gap-2">
              <Card key={S.txSeq} id={L.id} size="verdict" reveal />
              <TransitionName />
            </div>
            <div>
              <p class="mb-2.5 max-w-[52ch]">{text}</p>
              {hitsterText && <p class="mb-2.5 max-w-[52ch]"><b>{hitsterText}</b></p>}
              <Tags id={L.id} class="mt-2.5 mb-4" />
              <div class="mb-3 flex flex-wrap items-center gap-2.5">
                {S.earned
                  ? <Button variant="white" disabled>Chip gutgeschrieben</Button>
                  : <Button variant="ghost" size="sm" onClick={() => play('earn')}>Titel + Interpret gewusst? +1 Chip</Button>}
              </div>
              <Button onClick={() => play('next')}>{isOver(S) ? 'Zur Siegerehrung' : `Weiter: ${next.name} ist dran`}</Button>
            </div>
          </div>
          {(L.ok || thief) && (
            <div class="mt-[22px]">
              <div class="mb-2.5 flex flex-wrap items-baseline justify-between gap-2.5">
                <h2 class="text-[clamp(22px,3vw,28px)]">Zeitleiste von {shown.name}</h2>
                <span class="text-sm opacity-85">{shown.cards.length} von {S.target} Karten</span>
              </div>
              <Timeline player={shown} newId={L.id} />
            </div>
          )}
        </Panel>
      </section>
    </>
  );
}
