/* Song is playing: turntable, the player's timeline as record crates, chips and the HITSTER! corner. */
import { sourceOf } from '../audio/player';
import { ChipBox, HitsterZone } from '../components/Chips';
import { Crates } from '../components/Crates';
import { MiniCard, SongControls } from '../components/Mystery';
import { Head, HitsterOverlay } from '../components/Stage';
import { Turntable } from '../components/Turntable';
import { Button, Panel } from '../components/ui';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';

export function Play() {
  const p = S.players[S.cur];
  const s = S.pool[S.mystery!];
  const placer = S.placing !== null ? S.chal[S.placing] : null;
  const qr = !sourceOf(s) && S.play !== 'pc';
  return (
    <>
      <Head />
      <section class="grid grid-cols-[minmax(0,400px)_minmax(0,1fr)] items-start gap-x-8 gap-y-6 max-[900px]:grid-cols-1">
        <div class="grid justify-items-center gap-3 text-center">
          {qr ? <MiniCard /> : <Turntable />}
          <SongControls />
        </div>
        <Panel class="grid gap-3">
          <div class="flex flex-wrap items-baseline justify-between gap-2.5">
            <h2 class="text-[clamp(22px,3vw,28px)]">Jahreskisten</h2>
            <span class="text-sm opacity-85">
              {placer
                ? <><b style={{ color: PLAYER_COLORS[placer.pi] }}>{S.players[placer.pi].name}</b>: wähle eine andere Lücke</>
                : S.chal.length ? 'Hitster! läuft' : `${p.cards.length} von ${S.target} Karten`}
            </span>
          </div>
          <Crates player={p} />
          <div class="flex flex-wrap items-center gap-2.5">
            <Button variant="white" disabled={S.slot === null || !!placer} onClick={() => play('lock')}>Einloggen &amp; aufdecken</Button>
            <p class="m-0 flex-[1_1_220px] text-sm opacity-85">Gleiches Jahr wie die Nachbarkiste zählt als richtig. Controller: Stick wählen, unten bestätigen; Tastatur: Pfeile und Enter.</p>
          </div>
        </Panel>
        <ChipBox />
        {S.players.length > 1 ? <HitsterZone /> : <div />}
      </section>
      <HitsterOverlay />
    </>
  );
}
